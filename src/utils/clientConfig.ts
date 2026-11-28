import { createLogger } from "./logger.js";

const logger = createLogger("Config");

const MAX_POSITIVE_INT32 = 2_147_483_647;
const IPV4_LOOPBACK_PATTERN = /^127(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6_MAPPED_LOOPBACK_HEX_PATTERN = /^::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}$/;
const IPV6_MAPPED_LOOPBACK_DOTTED_PATTERN = /^::ffff:127(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

export interface Config {
  dokployUrl: string;
  fallbackUrl: string | undefined;
  authToken: string;
  customHeaders: Record<string, string>;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  /** Field names redacted on top of the built-in baseline, which always applies. */
  extraRedactFields: string[];
}

const RESERVED_CUSTOM_HEADER_NAMES = new Set(["x-api-key", "content-type", "accept"]);

export function normalizeDokployBaseUrl(rawUrl: string, envName: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed === "") {
    throw new Error(`Environment variable ${envName} is not defined`);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Environment variable ${envName} must be a valid http:// or https:// URL`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Environment variable ${envName} must use http:// or https:// protocol`);
  }

  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error(`Environment variable ${envName} must not contain credentials`);
  }

  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error(`Environment variable ${envName} must not contain query parameters or hash`);
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  const apiPath =
    cleanPath === "/api" || cleanPath.endsWith("/api") ? cleanPath : `${cleanPath}/api`;

  return `${parsed.origin}${apiPath}`;
}

export function isLoopbackUrl(urlString: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return false;
  }

  let host = parsed.hostname.toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) {
    host = host.slice(1, -1);
  }
  host = host.replace(/\.$/, "");

  if (host === "localhost" || host.endsWith(".localhost")) {
    return true;
  }
  if (IPV4_LOOPBACK_PATTERN.test(host)) {
    return true;
  }
  if (host === "::1" || host === "0:0:0:0:0:0:0:1") {
    return true;
  }
  return (
    IPV6_MAPPED_LOOPBACK_HEX_PATTERN.test(host) || IPV6_MAPPED_LOOPBACK_DOTTED_PATTERN.test(host)
  );
}

export function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  envName: string,
): number {
  if (raw === undefined) {
    return fallback;
  }

  const trimmed = raw.trim();
  if (trimmed === "") {
    return fallback;
  }

  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Environment variable ${envName} must be a positive integer between 1 and ${MAX_POSITIVE_INT32}`,
    );
  }

  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_POSITIVE_INT32) {
    throw new Error(
      `Environment variable ${envName} must be a positive integer between 1 and ${MAX_POSITIVE_INT32}`,
    );
  }

  return value;
}

export function parseCustomHeaders(rawHeaders: string | undefined): Record<string, string> {
  if (rawHeaders === undefined) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawHeaders);
  } catch {
    throw new Error(
      "Environment variable DOKPLOY_CUSTOM_HEADERS must be valid JSON containing an object of string header names to string values",
    );
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(
      "Environment variable DOKPLOY_CUSTOM_HEADERS must be a JSON object of string header names to string values",
    );
  }

  const customHeaders: Record<string, string> = {};
  for (const [name, value] of Object.entries(parsed)) {
    if (name.trim() === "") {
      throw new Error("Environment variable DOKPLOY_CUSTOM_HEADERS contains an empty header name");
    }

    if (RESERVED_CUSTOM_HEADER_NAMES.has(name.toLowerCase())) {
      throw new Error(
        "Environment variable DOKPLOY_CUSTOM_HEADERS cannot override reserved headers x-api-key, content-type, or accept; configure Dokploy authentication with DOKPLOY_API_KEY",
      );
    }

    if (typeof value !== "string") {
      throw new Error(
        "Environment variable DOKPLOY_CUSTOM_HEADERS must contain only string header values",
      );
    }

    customHeaders[name] = value;
  }

  return customHeaders;
}

export class ConfigManager {
  private static instance: ConfigManager | null = null;
  private config: Config | null = null;

  private constructor() {}

  static getInstance(): ConfigManager {
    if (ConfigManager.instance === null) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance as ConfigManager;
  }

  static resetInstance(): void {
    ConfigManager.instance = null;
  }

  getConfig(): Config {
    if (!this.config) {
      this.config = this.loadConfig();
    }
    return this.config;
  }

  private loadConfig(): Config {
    const rawDokployUrl = process.env.DOKPLOY_URL;
    const rawAuthToken = process.env.DOKPLOY_API_KEY;

    if (rawDokployUrl === undefined || rawDokployUrl.trim() === "") {
      throw new Error("Environment variable DOKPLOY_URL is not defined");
    }
    const authToken = rawAuthToken?.trim() ?? "";
    if (!authToken) {
      throw new Error("Environment variable DOKPLOY_API_KEY is not defined");
    }

    const dokployUrl = normalizeDokployBaseUrl(rawDokployUrl, "DOKPLOY_URL");

    const rawFallbackUrl = process.env.DOKPLOY_FALLBACK_URL?.trim();
    let fallbackUrl: string | undefined;
    if (rawFallbackUrl) {
      const normalizedFallback = normalizeDokployBaseUrl(rawFallbackUrl, "DOKPLOY_FALLBACK_URL");
      if (normalizedFallback === dokployUrl) {
        logger.warn(
          "DOKPLOY_FALLBACK_URL matches DOKPLOY_URL after normalization; fallback is disabled",
        );
      } else {
        fallbackUrl = normalizedFallback;
        if (new URL(fallbackUrl).protocol === "http:" && !isLoopbackUrl(fallbackUrl)) {
          logger.warn(
            "DOKPLOY_FALLBACK_URL uses plaintext http:// on a non-loopback address; API credentials would be sent unencrypted if fallback is used",
          );
        }
      }
    }

    if (!parseBoolean(process.env.DOKPLOY_REDACT_ENV, true)) {
      logger.warn(
        "DOKPLOY_REDACT_ENV=false is ignored: response redaction cannot be disabled in this build",
      );
    }
    const extraRedactFields =
      process.env.DOKPLOY_REDACT_FIELDS?.split(",")
        .map((f) => f.trim())
        .filter((f) => f.length > 0) ?? [];

    return {
      dokployUrl,
      fallbackUrl,
      authToken,
      customHeaders: parseCustomHeaders(process.env.DOKPLOY_CUSTOM_HEADERS),
      timeout: parsePositiveInt(process.env.DOKPLOY_TIMEOUT, 30_000, "DOKPLOY_TIMEOUT"),
      retryAttempts: parseInt(process.env.DOKPLOY_RETRY_ATTEMPTS || "3", 10),
      retryDelay: parseInt(process.env.DOKPLOY_RETRY_DELAY || "1000", 10),
      extraRedactFields,
    };
  }
}

export function getClientConfig(): Config {
  return ConfigManager.getInstance().getConfig();
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off", ""].includes(normalized)) return false;
  return fallback;
}
