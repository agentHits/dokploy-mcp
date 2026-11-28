import axios, {
  type AxiosAdapter,
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";
import {
  type ApiFailureCategory,
  type ApiFailureMeta,
  attachApiFailureMeta,
  canFailoverError,
  classifyFailure,
  type EndpointRole,
  getApiFailureMeta,
  isJsonContentType,
  isRedirectStatus,
  isUnexpectedNonJson2xx,
} from "./apiErrors.js";
import { type Config, isLoopbackUrl } from "./clientConfig.js";
import { createLogger } from "./logger.js";

const logger = createLogger("DokployClient");

const DEFAULT_PROBE_TIMEOUT_MS = 2_000;
const DEFAULT_INITIAL_STICKY_MS = 60_000;
const DEFAULT_MAX_STICKY_MS = 600_000;
const MAX_PROBE_CONTENT_LENGTH = 64 * 1024;

const BASE_REDACT_HEADERS = ["x-api-key", "authorization", "cookie"] as const;
const GATEWAY_STATUS_CODES = new Set([502, 503, 504]);
const DISAMBIGUATE_STATUS_CODES = new Set([403, 404]);

export interface DokployApiClient {
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
  post<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>>;
  setAuthToken(token: string): void;
  clearAuthToken(): void;
  getActiveEndpoint(): EndpointRole;
}

export interface ApiClientOptions {
  adapter?: AxiosAdapter;
  now?: () => number;
  probeTimeoutMs?: number;
  initialStickyMs?: number;
  maxStickyMs?: number;
}

type PrimaryProbeResult =
  | { status: "healthy" }
  | { status: "edge-blocked"; error: Error }
  | { status: "unreachable"; error: unknown };

type FallbackProbeOutcome = "verified" | "unreachable" | "unverified";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitizeLogPath(path: string): string {
  const cutIndex = path.search(/[?#]/);
  return cutIndex === -1 ? path : path.slice(0, cutIndex);
}

function sanitizeProbeHeaders(headers: Record<string, string>): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower === "x-api-key" || lower === "content-type" || lower === "accept") {
      continue;
    }
    sanitized[key] = value;
  }
  return sanitized;
}

function createSyntheticHttpError(
  message: string,
  response: AxiosResponse<unknown>,
  meta?: ApiFailureMeta,
): AxiosError {
  const err = new AxiosError(
    message,
    AxiosError.ERR_BAD_RESPONSE,
    response.config,
    response.request,
    response,
  );
  if (meta !== undefined) {
    attachApiFailureMeta(err, meta);
  }
  return err;
}

function createFallbackUnverifiedError(): Error {
  const err = new Error("Fallback endpoint did not match Dokploy");
  attachApiFailureMeta(err, {
    category: "fallback-unverified",
    endpoint: "fallback",
  });
  return err;
}

function isValidFallbackHealthResponse(response: AxiosResponse<unknown>): boolean {
  return (
    response.status === 200 &&
    isJsonContentType(response.headers) &&
    isPlainObject(response.data) &&
    response.data.ok === true
  );
}

function isValidFallbackAuthResponse(response: AxiosResponse<unknown>): boolean {
  return (
    response.status === 401 &&
    isJsonContentType(response.headers) &&
    isPlainObject(response.data) &&
    typeof response.data.message === "string"
  );
}

async function probeGet(
  urlBase: string,
  path: string,
  extraHeaders: Record<string, string>,
  probeTimeoutMs: number,
  adapter?: AxiosAdapter,
): Promise<AxiosResponse<unknown>> {
  const safeExtraHeaders = sanitizeProbeHeaders(extraHeaders);
  const signal = AbortSignal.timeout(probeTimeoutMs);
  try {
    return await axios.request({
      method: "GET",
      baseURL: urlBase,
      url: path,
      headers: {
        Accept: "application/json",
        ...safeExtraHeaders,
      },
      maxRedirects: 0,
      allowAbsoluteUrls: false,
      maxContentLength: MAX_PROBE_CONTENT_LENGTH,
      timeout: probeTimeoutMs,
      signal,
      validateStatus: () => true,
      redact: [...BASE_REDACT_HEADERS, ...Object.keys(safeExtraHeaders)],
      ...(isLoopbackUrl(urlBase) ? { proxy: false as const } : {}),
      ...(adapter !== undefined ? { adapter } : {}),
    });
  } catch (error) {
    if (signal.aborted) {
      attachApiFailureMeta(error, {
        category: "timeout",
        code: "TimeoutError",
      });
    }
    throw error;
  }
}

export function createApiClient(config: Config, options?: ApiClientOptions): DokployApiClient {
  const now = options?.now ?? (() => Date.now());
  const probeTimeoutMs =
    options?.probeTimeoutMs ?? Math.min(config.timeout, DEFAULT_PROBE_TIMEOUT_MS);
  const initialStickyMs = options?.initialStickyMs ?? DEFAULT_INITIAL_STICKY_MS;
  const maxStickyMs = options?.maxStickyMs ?? DEFAULT_MAX_STICKY_MS;

  let authToken: string | undefined = config.authToken;
  let fallbackUntil = 0;
  let backoffMs = initialStickyMs;
  let hasActiveBackoff = false;
  let primarySuspect = false;
  let stateEpoch = 0;
  let recoveryEpoch = 0;
  let fallbackEpoch = 0;

  const inFlightProbe: {
    primary?: Promise<PrimaryProbeResult>;
    fallback?: Promise<FallbackProbeOutcome>;
  } = {};

  const attachAuthInterceptor = (instance: AxiosInstance): void => {
    instance.interceptors.request.use((reqConfig) => {
      if (authToken !== undefined) {
        reqConfig.headers.set("x-api-key", authToken);
      } else {
        reqConfig.headers.delete("x-api-key");
      }
      return reqConfig;
    });
  };

  const primaryClient = axios.create({
    baseURL: config.dokployUrl,
    timeout: config.timeout,
    maxRedirects: 0,
    allowAbsoluteUrls: false,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...config.customHeaders,
    },
    redact: [...BASE_REDACT_HEADERS, ...Object.keys(config.customHeaders)],
    ...(isLoopbackUrl(config.dokployUrl) ? { proxy: false as const } : {}),
    ...(options?.adapter !== undefined ? { adapter: options.adapter } : {}),
  });
  attachAuthInterceptor(primaryClient);

  const fallbackClient =
    config.fallbackUrl !== undefined
      ? axios.create({
          baseURL: config.fallbackUrl,
          timeout: config.timeout,
          maxRedirects: 0,
          allowAbsoluteUrls: false,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          redact: [...BASE_REDACT_HEADERS],
          ...(isLoopbackUrl(config.fallbackUrl) ? { proxy: false as const } : {}),
          ...(options?.adapter !== undefined ? { adapter: options.adapter } : {}),
        })
      : undefined;
  if (fallbackClient !== undefined) {
    attachAuthInterceptor(fallbackClient);
  }

  function markPrimaryHealthy(): void {
    if (fallbackUntil !== 0 || primarySuspect || hasActiveBackoff) {
      stateEpoch += 1;
      recoveryEpoch += 1;
    }
    fallbackUntil = 0;
    primarySuspect = false;
    backoffMs = initialStickyMs;
    hasActiveBackoff = false;
  }

  function commitFallback(
    reason: ApiFailureCategory,
    safeCode: string | undefined,
    expectedRecoveryEpoch: number,
    expectedFallbackEpoch: number,
  ): void {
    if (recoveryEpoch !== expectedRecoveryEpoch || fallbackEpoch !== expectedFallbackEpoch) {
      return;
    }
    if (hasActiveBackoff) {
      backoffMs = Math.min(backoffMs * 2, maxStickyMs);
    } else {
      backoffMs = initialStickyMs;
      hasActiveBackoff = true;
    }
    const stickyMs = backoffMs;
    fallbackUntil = now() + stickyMs;
    primarySuspect = false;
    fallbackEpoch += 1;
    stateEpoch += 1;

    logger.warn("Switching API route to fallback", {
      from: "primary",
      to: "fallback",
      reason,
      ...(safeCode !== undefined ? { code: safeCode } : {}),
      stickyMs,
    });
  }

  function logSuccess(
    endpoint: EndpointRole,
    method: "GET" | "POST",
    url: string,
    status: number,
    startTime: number,
  ): void {
    logger.info("API request completed", {
      endpoint,
      method,
      url: sanitizeLogPath(url),
      status,
      duration: `${Math.max(0, now() - startTime)}ms`,
    });
  }

  function logFinalFailure(
    endpoint: EndpointRole,
    method: "GET" | "POST",
    url: string,
    error: unknown,
  ): void {
    const meta = getApiFailureMeta(error);
    const classified = classifyFailure(error);
    const category = meta?.category ?? classified.category;
    const safeCode = meta?.code ?? classified.safeCode;
    const status = classified.status;

    logger.error("API request failed", {
      endpoint,
      method,
      url: sanitizeLogPath(url),
      ...(status !== undefined ? { status } : {}),
      category,
      ...(safeCode !== undefined ? { code: safeCode } : {}),
    });
  }

  async function probePrimary(): Promise<PrimaryProbeResult> {
    if (inFlightProbe.primary !== undefined) {
      return inFlightProbe.primary;
    }

    const promise = (async (): Promise<PrimaryProbeResult> => {
      try {
        const response = await probeGet(
          config.dokployUrl,
          "/project.all",
          config.customHeaders,
          probeTimeoutMs,
          options?.adapter,
        );
        const status = response.status;

        if (isRedirectStatus(status)) {
          return {
            status: "edge-blocked",
            error: createSyntheticHttpError("Primary probe blocked by redirect", response, {
              category: "edge-blocked",
              endpoint: "primary",
            }),
          };
        }

        if (GATEWAY_STATUS_CODES.has(status)) {
          return {
            status: "unreachable",
            error: createSyntheticHttpError("Primary probe received gateway error", response),
          };
        }

        if (status === 401) {
          if (isJsonContentType(response.headers) && isPlainObject(response.data)) {
            return { status: "healthy" };
          }
          return {
            status: "edge-blocked",
            error: createSyntheticHttpError("Primary probe received non-JSON 401", response, {
              category: "edge-blocked",
              endpoint: "primary",
            }),
          };
        }

        if (isJsonContentType(response.headers)) {
          return { status: "healthy" };
        }

        return {
          status: "edge-blocked",
          error: createSyntheticHttpError("Primary probe received non-JSON response", response, {
            category: "edge-blocked",
            endpoint: "primary",
          }),
        };
      } catch (error) {
        return { status: "unreachable", error };
      }
    })();

    inFlightProbe.primary = promise;
    try {
      return await promise;
    } finally {
      if (inFlightProbe.primary === promise) {
        delete inFlightProbe.primary;
      }
    }
  }

  async function verifyFallbackFingerprint(): Promise<FallbackProbeOutcome> {
    if (config.fallbackUrl === undefined) {
      return "unreachable";
    }
    if (inFlightProbe.fallback !== undefined) {
      return inFlightProbe.fallback;
    }

    const fallbackBase = config.fallbackUrl;
    const promise = (async (): Promise<FallbackProbeOutcome> => {
      const [healthRes, authRes] = await Promise.allSettled([
        probeGet(fallbackBase, "/health", {}, probeTimeoutMs, options?.adapter),
        probeGet(fallbackBase, "/project.all", {}, probeTimeoutMs, options?.adapter),
      ]);

      if (healthRes.status === "fulfilled" && !isValidFallbackHealthResponse(healthRes.value)) {
        logger.warn("Fallback fingerprint verification failed", {
          endpoint: "fallback",
          reason: "fallback-unverified",
        });
        return "unverified";
      }

      if (authRes.status === "fulfilled" && !isValidFallbackAuthResponse(authRes.value)) {
        logger.warn("Fallback fingerprint verification failed", {
          endpoint: "fallback",
          reason: "fallback-unverified",
        });
        return "unverified";
      }

      if (healthRes.status === "rejected" || authRes.status === "rejected") {
        return "unreachable";
      }

      return "verified";
    })();

    inFlightProbe.fallback = promise;
    try {
      return await promise;
    } finally {
      if (inFlightProbe.fallback === promise) {
        delete inFlightProbe.fallback;
      }
    }
  }

  async function invokeInstance<T>(
    instance: AxiosInstance,
    method: "GET" | "POST",
    url: string,
    data: unknown,
    requestConfig?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    if (method === "GET") {
      return instance.get<T>(url, requestConfig);
    }
    return instance.post<T>(url, data, requestConfig);
  }

  function isRealDokployJsonError(error: unknown): boolean {
    const meta = getApiFailureMeta(error);
    if (meta?.category === "edge-blocked" || meta?.category === "fallback-unverified") {
      return false;
    }
    const classified = classifyFailure(error);
    return (
      classified.status !== undefined &&
      !classified.isRedirect &&
      !GATEWAY_STATUS_CODES.has(classified.status) &&
      !classified.isNonJsonError
    );
  }

  async function executeRequest<T>(
    method: "GET" | "POST",
    url: string,
    data: unknown,
    requestConfig?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    // Fast path when no fallback is configured: zero probes, no non-JSON 404 override.
    if (fallbackClient === undefined) {
      const startTime = now();
      try {
        const response = await invokeInstance<T>(primaryClient, method, url, data, requestConfig);
        if (isUnexpectedNonJson2xx(response)) {
          throw createSyntheticHttpError("Unexpected non-JSON 2xx response", response, {
            category: "edge-blocked",
            endpoint: "primary",
          });
        }
        logSuccess("primary", method, url, response.status, startTime);
        return response;
      } catch (error) {
        const classified = classifyFailure(error);
        if (getApiFailureMeta(error) === undefined && classified.category !== "unknown") {
          attachApiFailureMeta(error, {
            category: classified.category,
            endpoint: "primary",
            ...(classified.safeCode !== undefined ? { code: classified.safeCode } : {}),
          });
        }
        logFinalFailure("primary", method, url, error);
        throw error;
      }
    }

    const activeFallbackClient = fallbackClient;
    const attemptedRoles = new Set<EndpointRole>();
    let fallbackWasUnverified = false;

    const executeOnPrimary = async (): Promise<AxiosResponse<T>> => {
      attemptedRoles.add("primary");
      const startTime = now();
      try {
        const response = await invokeInstance<T>(primaryClient, method, url, data, requestConfig);
        if (isUnexpectedNonJson2xx(response)) {
          throw createSyntheticHttpError("Unexpected non-JSON 2xx response", response, {
            category: "edge-blocked",
            endpoint: "primary",
          });
        }
        markPrimaryHealthy();
        logSuccess("primary", method, url, response.status, startTime);
        return response;
      } catch (error) {
        let classified = classifyFailure(error);
        const status = classified.status;

        if (
          status !== undefined &&
          DISAMBIGUATE_STATUS_CODES.has(status) &&
          classified.isNonJsonError &&
          getApiFailureMeta(error)?.category !== "edge-blocked"
        ) {
          const probeResult = await probePrimary();
          if (probeResult.status === "healthy") {
            markPrimaryHealthy();
            logFinalFailure("primary", method, url, error);
            throw error;
          }
          attachApiFailureMeta(error, {
            category: "edge-blocked",
            endpoint: "primary",
            ...(classified.safeCode !== undefined ? { code: classified.safeCode } : {}),
          });
          classified = classifyFailure(error);
        }

        if (isRealDokployJsonError(error)) {
          markPrimaryHealthy();
          logFinalFailure("primary", method, url, error);
          throw error;
        }

        primarySuspect = true;
        stateEpoch += 1;

        if (getApiFailureMeta(error) === undefined && classified.category !== "unknown") {
          attachApiFailureMeta(error, {
            category: classified.category,
            endpoint: "primary",
            ...(classified.safeCode !== undefined ? { code: classified.safeCode } : {}),
          });
        }

        if (canFailoverError(error, method) && !attemptedRoles.has("fallback")) {
          const preVerifyRecoveryEpoch = recoveryEpoch;
          const preVerifyFallbackEpoch = fallbackEpoch;
          const fallbackOutcome = await verifyFallbackFingerprint();

          if (fallbackOutcome === "verified") {
            commitFallback(
              classified.category,
              classified.safeCode,
              preVerifyRecoveryEpoch,
              preVerifyFallbackEpoch,
            );
            return executeOnFallback();
          }
          if (fallbackOutcome === "unverified") {
            const unverifiedErr = createFallbackUnverifiedError();
            logFinalFailure("fallback", method, url, unverifiedErr);
            throw unverifiedErr;
          }
        }

        if (fallbackWasUnverified) {
          const unverifiedErr = createFallbackUnverifiedError();
          logFinalFailure("fallback", method, url, unverifiedErr);
          throw unverifiedErr;
        }

        logFinalFailure("primary", method, url, error);
        throw error;
      }
    };

    const executeOnFallback = async (): Promise<AxiosResponse<T>> => {
      attemptedRoles.add("fallback");
      const startTime = now();
      let response: AxiosResponse<T>;
      try {
        response = await invokeInstance<T>(activeFallbackClient, method, url, data, requestConfig);
      } catch (error) {
        if (isRealDokployJsonError(error)) {
          logFinalFailure("fallback", method, url, error);
          throw error;
        }

        const classified = classifyFailure(error);
        const status = classified.status;

        if (
          status !== undefined &&
          DISAMBIGUATE_STATUS_CODES.has(status) &&
          classified.isNonJsonError &&
          getApiFailureMeta(error)?.category !== "fallback-unverified"
        ) {
          const verifyOutcome = await verifyFallbackFingerprint();
          if (verifyOutcome === "verified") {
            logFinalFailure("fallback", method, url, error);
            throw error;
          }
          if (verifyOutcome === "unverified") {
            fallbackWasUnverified = true;
          }
          fallbackUntil = 0;
          stateEpoch += 1;

          if (method === "GET" && !attemptedRoles.has("primary")) {
            logger.warn("Switching API route to primary", {
              from: "fallback",
              to: "primary",
              reason: fallbackWasUnverified ? "fallback-unverified" : "network",
            });
            return executeOnPrimary();
          }

          if (fallbackWasUnverified) {
            const unverifiedErr = createFallbackUnverifiedError();
            logFinalFailure("fallback", method, url, unverifiedErr);
            throw unverifiedErr;
          }

          logFinalFailure("fallback", method, url, error);
          throw error;
        }

        fallbackUntil = 0;
        stateEpoch += 1;

        if (classified.isNonJsonError || classified.isRedirect) {
          fallbackWasUnverified = true;
        }

        if (getApiFailureMeta(error) === undefined && classified.category !== "unknown") {
          attachApiFailureMeta(error, {
            category: classified.category,
            endpoint: "fallback",
            ...(classified.safeCode !== undefined ? { code: classified.safeCode } : {}),
          });
        }

        const canTryPrimary =
          !attemptedRoles.has("primary") &&
          (canFailoverError(error, method) || (method === "GET" && classified.isNonJsonError));

        if (canTryPrimary) {
          logger.warn("Switching API route to primary", {
            from: "fallback",
            to: "primary",
            reason: fallbackWasUnverified ? "fallback-unverified" : classified.category,
            ...(classified.safeCode !== undefined ? { code: classified.safeCode } : {}),
          });
          return executeOnPrimary();
        }

        if (fallbackWasUnverified) {
          const unverifiedErr = createFallbackUnverifiedError();
          logFinalFailure("fallback", method, url, unverifiedErr);
          throw unverifiedErr;
        }

        logFinalFailure("fallback", method, url, error);
        throw error;
      }

      if (isUnexpectedNonJson2xx(response)) {
        fallbackUntil = 0;
        stateEpoch += 1;
        fallbackWasUnverified = true;
        logger.warn("Fallback returned unexpected non-JSON response", {
          endpoint: "fallback",
          reason: "fallback-unverified",
        });

        if (method === "GET" && !attemptedRoles.has("primary")) {
          logger.warn("Switching API route to primary", {
            from: "fallback",
            to: "primary",
            reason: "fallback-unverified",
          });
          return executeOnPrimary();
        }

        const unverifiedErr = createFallbackUnverifiedError();
        logFinalFailure("fallback", method, url, unverifiedErr);
        throw unverifiedErr;
      }

      logSuccess("fallback", method, url, response.status, startTime);
      return response;
    };

    const currentNow = now();

    // Active sticky window: verify fallback with TTL = 0 before sending credentials.
    if (fallbackUntil > 0 && currentNow < fallbackUntil) {
      const outcome = await verifyFallbackFingerprint();
      if (outcome === "verified") {
        return executeOnFallback();
      }
      attemptedRoles.add("fallback");
      if (outcome === "unverified") {
        fallbackWasUnverified = true;
      }
      fallbackUntil = 0;
      stateEpoch += 1;
      logger.warn("Switching API route to primary", {
        from: "fallback",
        to: "primary",
        reason: outcome === "unverified" ? "fallback-unverified" : "network",
      });
      return executeOnPrimary();
    }

    // Primary is suspect or sticky window expired: run fast inline primary probe.
    if (primarySuspect || (fallbackUntil > 0 && currentNow >= fallbackUntil)) {
      const startStateEpoch = stateEpoch;
      const startRecoveryEpoch = recoveryEpoch;
      const startFallbackEpoch = fallbackEpoch;
      const wasOnFallback = fallbackUntil > 0;
      const probeResult = await probePrimary();

      if (probeResult.status === "healthy") {
        if (stateEpoch === startStateEpoch) {
          if (wasOnFallback) {
            logger.warn("Switching API route to primary", {
              from: "fallback",
              to: "primary",
              reason: "primary-recovered",
            });
          }
          fallbackUntil = 0;
          primarySuspect = false;
          recoveryEpoch += 1;
          stateEpoch += 1;
        }
        return executeOnPrimary();
      }

      const fallbackOutcome = await verifyFallbackFingerprint();
      if (fallbackOutcome === "verified") {
        const probeClassified = classifyFailure(probeResult.error);
        commitFallback(
          probeClassified.category,
          probeClassified.safeCode,
          startRecoveryEpoch,
          startFallbackEpoch,
        );
        return executeOnFallback();
      }

      if (fallbackOutcome === "unverified") {
        const unverifiedErr = createFallbackUnverifiedError();
        logFinalFailure("fallback", method, url, unverifiedErr);
        throw unverifiedErr;
      }

      const probeClassified = classifyFailure(probeResult.error);
      const existingProbeMeta = getApiFailureMeta(probeResult.error);
      if (
        probeClassified.category !== "unknown" &&
        (existingProbeMeta === undefined || existingProbeMeta.endpoint === undefined)
      ) {
        attachApiFailureMeta(probeResult.error, {
          category: probeClassified.category,
          endpoint: "primary",
          ...(probeClassified.safeCode !== undefined ? { code: probeClassified.safeCode } : {}),
        });
      }
      logFinalFailure("primary", method, url, probeResult.error);
      throw probeResult.error;
    }

    // Healthy primary: zero probe overhead.
    return executeOnPrimary();
  }

  return {
    get<T = unknown>(url: string, requestConfig?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
      return executeRequest<T>("GET", url, undefined, requestConfig);
    },
    post<T = unknown>(
      url: string,
      data?: unknown,
      requestConfig?: AxiosRequestConfig,
    ): Promise<AxiosResponse<T>> {
      return executeRequest<T>("POST", url, data, requestConfig);
    },
    setAuthToken(token: string): void {
      const trimmed = token.trim();
      authToken = trimmed.length > 0 ? trimmed : undefined;
      logger.info("Auth token updated for API client");
    },
    clearAuthToken(): void {
      authToken = undefined;
      logger.info("Auth token cleared from API client");
    },
    getActiveEndpoint(): EndpointRole {
      return fallbackClient !== undefined && fallbackUntil > 0 && now() < fallbackUntil
        ? "fallback"
        : "primary";
    },
  };
}
