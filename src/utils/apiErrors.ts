export type EndpointRole = "primary" | "fallback";

export type ApiFailureCategory =
  | "network"
  | "timeout"
  | "connection-reset"
  | "tls-error"
  | "edge-blocked"
  | "fallback-unverified"
  | "unknown";

export interface ApiFailureMeta {
  category: ApiFailureCategory;
  endpoint?: EndpointRole;
  code?: string;
}

export interface ClassifiedFailure {
  category: ApiFailureCategory;
  isPreConnect: boolean;
  isRedirect: boolean;
  isNonJsonError: boolean;
  safeCode: string | undefined;
  status: number | undefined;
}

export const API_FAILURE_META = Symbol.for("dokploy.apiFailureMeta");

const SAFE_CODE_PATTERN = /^[A-Za-z0-9_]{2,64}$/;
const MAX_ERROR_DEPTH = 8;

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const GATEWAY_STATUS_CODES = new Set([502, 503, 504]);
const RETRYABLE_STATUS_CODES = new Set([408, 429, 502, 503, 504]);

const PRE_CONNECT_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EAI_NONAME",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EHOSTDOWN",
  "ENETDOWN",
  "EADDRNOTAVAIL",
  "ConnectionRefused",
  "FailedToOpenSocket",
  "UnableToResolveHost",
]);

const TLS_ERROR_CODES = new Set([
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_UNTRUSTED",
  "HOSTNAME_MISMATCH",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "ERR_TLS_HANDSHAKE_TIMEOUT",
  "UNKNOWN_CERTIFICATE_VERIFICATION_ERROR",
  "UnableToVerifyCertificate",
]);

const TIMEOUT_CODES = new Set(["ECONNABORTED", "ETIMEDOUT", "TimeoutError"]);
const CONNECTION_RESET_CODES = new Set(["ECONNRESET", "EPIPE", "ConnectionClosed"]);

const SAFE_FAILURE_DETAILS: Record<ApiFailureCategory, string> = {
  network:
    "The Dokploy API request failed (network unreachable or connection refused). Verify that the Dokploy server or configured fallback tunnel is running.",
  timeout:
    "The Dokploy API request failed (request timed out). The Dokploy endpoint did not respond within DOKPLOY_TIMEOUT.",
  "connection-reset":
    "The Dokploy API request failed (connection reset before response). For write operations, inspect current state before retrying.",
  "tls-error":
    "The Dokploy API request failed (TLS handshake failed). Check the server TLS certificate or use a configured fallback tunnel.",
  "edge-blocked":
    "The Dokploy API request was blocked by an intermediate proxy or WAF before reaching Dokploy (redirect or non-JSON response). Check access headers/allowlist or start the configured fallback tunnel.",
  "fallback-unverified":
    "The Dokploy API request failed: the primary endpoint is unavailable and the configured fallback endpoint did not match Dokploy (credentials were not sent to fallback). Verify that the tunnel is listening on the configured fallback port.",
  unknown: "The Dokploy API request failed",
};

const KNOWN_FAILURE_CATEGORIES = new Set<string>(Object.keys(SAFE_FAILURE_DETAILS));

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isApiFailureCategory(value: unknown): value is ApiFailureCategory {
  return typeof value === "string" && KNOWN_FAILURE_CATEGORIES.has(value);
}

function isTlsErrorCode(code: string): boolean {
  return (
    TLS_ERROR_CODES.has(code) ||
    code.startsWith("ERR_TLS_") ||
    code.startsWith("ERR_SSL_") ||
    code.startsWith("TLS")
  );
}

function isPreConnectOrTlsCode(code: string): boolean {
  return PRE_CONNECT_CODES.has(code) || isTlsErrorCode(code);
}

function isJsonMediaType(value: string): boolean {
  const mediaType = value.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  return (
    mediaType === "application/json" || (mediaType.includes("/") && mediaType.endsWith("+json"))
  );
}

function readContentTypeHeader(headers: unknown): string | undefined {
  if (headers === null || typeof headers !== "object") {
    return undefined;
  }

  let raw: unknown;
  if ("get" in headers && typeof (headers as { get?: unknown }).get === "function") {
    raw = (headers as { get(name: string): unknown }).get("content-type");
  } else {
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
      if (key.toLowerCase() === "content-type") {
        raw = value;
        break;
      }
    }
  }

  if (typeof raw === "string") {
    return raw;
  }
  if (Array.isArray(raw)) {
    const parts = raw.filter((item): item is string => typeof item === "string");
    return parts.length > 0 ? parts.join(", ") : undefined;
  }
  return undefined;
}

function readSafeCode(node: Record<string, unknown>): string | undefined {
  if (typeof node.code === "string" && SAFE_CODE_PATTERN.test(node.code)) {
    return node.code;
  }
  if (node.name === "TimeoutError") {
    return "TimeoutError";
  }
  return undefined;
}

interface LeafExtractionResult {
  codes: string[];
  hasUnclassifiedLeaf: boolean;
}

function extractLeafErrorCodes(error: unknown): LeafExtractionResult {
  const codes: string[] = [];
  let hasUnclassifiedLeaf = false;
  const visited = new Set<unknown>();

  const visit = (node: unknown, depth: number): boolean => {
    if (node === null || typeof node !== "object") {
      return false;
    }
    if (visited.has(node)) {
      return false;
    }
    if (depth > MAX_ERROR_DEPTH) {
      hasUnclassifiedLeaf = true;
      return true;
    }
    visited.add(node);

    const record = node as Record<string, unknown>;
    const ownCode = readSafeCode(record);

    if (Array.isArray(record.errors)) {
      if (record.errors.length === 0) {
        hasUnclassifiedLeaf = true;
        return true;
      }
      for (const child of record.errors) {
        const childHandled = visit(child, depth + 1);
        if (!childHandled) {
          hasUnclassifiedLeaf = true;
        }
      }
      return true;
    }

    if ("cause" in record && record.cause !== undefined && record.cause !== null) {
      const prevCodesLen = codes.length;
      const prevUnclassified = hasUnclassifiedLeaf;
      const causeHandled = visit(record.cause, depth + 1);
      if (
        causeHandled &&
        (codes.length > prevCodesLen || hasUnclassifiedLeaf !== prevUnclassified)
      ) {
        return true;
      }
    }

    if (ownCode !== undefined) {
      codes.push(ownCode);
      return true;
    }

    return false;
  };

  visit(error, 0);
  return { codes, hasUnclassifiedLeaf };
}

export function attachApiFailureMeta(error: unknown, meta: ApiFailureMeta): void {
  if (error === null || typeof error !== "object") {
    return;
  }
  Object.defineProperty(error, API_FAILURE_META, {
    value: meta,
    configurable: true,
    writable: true,
    enumerable: false,
  });
}

export function getApiFailureMeta(error: unknown): ApiFailureMeta | undefined {
  if (error === null || typeof error !== "object") {
    return undefined;
  }
  const meta = (error as Record<PropertyKey, unknown>)[API_FAILURE_META];
  if (!isRecord(meta) || !isApiFailureCategory(meta.category)) {
    return undefined;
  }
  return meta as unknown as ApiFailureMeta;
}

export function getHttpStatus(error: unknown): number | undefined {
  if (!isRecord(error) || !isRecord(error.response)) {
    return undefined;
  }
  return typeof error.response.status === "number" ? error.response.status : undefined;
}

export function isRedirectStatus(status: number | undefined): boolean {
  return status !== undefined && REDIRECT_STATUS_CODES.has(status);
}

export function isJsonContentType(headers: unknown): boolean {
  const contentType = readContentTypeHeader(headers);
  return contentType !== undefined && isJsonMediaType(contentType);
}

export function isNonJsonHttpResponse(response: unknown): boolean {
  if (!isRecord(response)) {
    return false;
  }
  const contentType = readContentTypeHeader(response.headers);
  if (contentType !== undefined) {
    return !isJsonMediaType(contentType);
  }
  return typeof response.data === "string" && response.data.trim().length > 0;
}

export function isUnexpectedNonJson2xx(response: unknown): boolean {
  if (!isRecord(response) || typeof response.status !== "number") {
    return false;
  }
  if (response.status < 200 || response.status >= 300 || response.status === 204) {
    return false;
  }
  const contentType = readContentTypeHeader(response.headers);
  if (contentType === undefined) {
    return !(response.data === "" || response.data == null);
  }
  return !isJsonMediaType(contentType);
}

export function classifyFailure(error: unknown): ClassifiedFailure {
  const meta = getApiFailureMeta(error);
  const status = getHttpStatus(error);
  const response = isRecord(error) && isRecord(error.response) ? error.response : undefined;
  const isRedirect = isRedirectStatus(status);
  const isNonJsonError =
    response !== undefined
      ? isNonJsonHttpResponse(response) || isUnexpectedNonJson2xx(response)
      : false;
  const { codes, hasUnclassifiedLeaf } = extractLeafErrorCodes(error);

  if (meta?.category === "fallback-unverified") {
    return {
      category: "fallback-unverified",
      isPreConnect: false,
      isRedirect,
      isNonJsonError,
      safeCode: meta.code ?? codes[0],
      status,
    };
  }

  if (meta?.category === "edge-blocked") {
    return {
      category: "edge-blocked",
      isPreConnect: false,
      isRedirect,
      isNonJsonError,
      safeCode: meta.code ?? codes[0],
      status,
    };
  }

  if (meta?.category === "timeout") {
    return {
      category: "timeout",
      isPreConnect: false,
      isRedirect,
      isNonJsonError,
      safeCode: meta.code ?? codes[0],
      status,
    };
  }

  if (status !== undefined) {
    if (isRedirect) {
      return {
        category: "edge-blocked",
        isPreConnect: false,
        isRedirect: true,
        isNonJsonError: false,
        safeCode: codes[0],
        status,
      };
    }

    if (response !== undefined && isUnexpectedNonJson2xx(response)) {
      return {
        category: "edge-blocked",
        isPreConnect: false,
        isRedirect: false,
        isNonJsonError: true,
        safeCode: codes[0],
        status,
      };
    }

    return {
      category: "unknown",
      isPreConnect: false,
      isRedirect: false,
      isNonJsonError,
      safeCode: codes[0],
      status,
    };
  }

  const isPreConnect =
    codes.length > 0 && !hasUnclassifiedLeaf && codes.every(isPreConnectOrTlsCode);

  const resetCode = codes.find((code) => CONNECTION_RESET_CODES.has(code));
  if (resetCode !== undefined) {
    return {
      category: "connection-reset",
      isPreConnect,
      isRedirect: false,
      isNonJsonError: false,
      safeCode: resetCode,
      status: undefined,
    };
  }

  const timeoutCode = codes.find((code) => TIMEOUT_CODES.has(code));
  if (timeoutCode !== undefined) {
    return {
      category: "timeout",
      isPreConnect,
      isRedirect: false,
      isNonJsonError: false,
      safeCode: timeoutCode,
      status: undefined,
    };
  }

  const tlsCode = codes.find(isTlsErrorCode);
  if (tlsCode !== undefined) {
    return {
      category: "tls-error",
      isPreConnect,
      isRedirect: false,
      isNonJsonError: false,
      safeCode: tlsCode,
      status: undefined,
    };
  }

  const networkCode = codes.find((code) => PRE_CONNECT_CODES.has(code) || code === "ERR_NETWORK");
  if (networkCode !== undefined) {
    return {
      category: "network",
      isPreConnect,
      isRedirect: false,
      isNonJsonError: false,
      safeCode: networkCode,
      status: undefined,
    };
  }

  return {
    category: "unknown",
    isPreConnect,
    isRedirect: false,
    isNonJsonError: false,
    safeCode: codes[0],
    status: undefined,
  };
}

export function canFailoverError(error: unknown, method: "GET" | "POST"): boolean {
  const meta = getApiFailureMeta(error);
  if (meta?.category === "fallback-unverified") {
    return false;
  }

  const classified = classifyFailure(error);

  if (classified.status === undefined) {
    if (classified.isPreConnect) {
      return true;
    }
    if (method === "POST") {
      return false;
    }
    if (isRecord(error) && error.code === "ERR_CANCELED" && classified.category !== "timeout") {
      return false;
    }
    return true;
  }

  if (classified.isRedirect) {
    return true;
  }

  if (
    meta?.category === "edge-blocked" &&
    (classified.status === 403 || classified.status === 404)
  ) {
    return true;
  }

  if (classified.status >= 200 && classified.status < 300 && classified.isNonJsonError) {
    return method === "GET";
  }

  if (GATEWAY_STATUS_CODES.has(classified.status)) {
    return method === "GET";
  }

  return false;
}

export function isRetryableTransportError(error: unknown): boolean {
  const meta = getApiFailureMeta(error);
  if (meta?.category === "fallback-unverified" || meta?.category === "edge-blocked") {
    return false;
  }

  const classified = classifyFailure(error);
  if (classified.category === "fallback-unverified" || classified.category === "edge-blocked") {
    return false;
  }

  if (classified.status !== undefined) {
    return RETRYABLE_STATUS_CODES.has(classified.status);
  }

  if (!isRecord(error) || isRecord(error.response)) {
    return false;
  }

  if (
    classified.isPreConnect ||
    classified.category === "network" ||
    classified.category === "timeout" ||
    classified.category === "connection-reset" ||
    classified.category === "tls-error"
  ) {
    return true;
  }

  const code = typeof error.code === "string" ? error.code : undefined;
  return "request" in error || code === "ECONNABORTED" || code === "ETIMEDOUT";
}

export function getSafeFailureDetails(error: unknown): string | undefined {
  const meta = getApiFailureMeta(error);
  if (meta !== undefined) {
    return SAFE_FAILURE_DETAILS[meta.category];
  }

  const classified = classifyFailure(error);
  if (classified.category !== "unknown") {
    return SAFE_FAILURE_DETAILS[classified.category];
  }

  if (classified.status === undefined) {
    return SAFE_FAILURE_DETAILS.unknown;
  }

  return undefined;
}
