import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  ConfigManager,
  getClientConfig,
  isLoopbackUrl,
  normalizeDokployBaseUrl,
  parseCustomHeaders,
  parsePositiveInt,
} from "./clientConfig.js";
import { redactSensitive } from "./redactSensitive.js";

describe("parseCustomHeaders", () => {
  it("returns no custom headers when unset", () => {
    expect(parseCustomHeaders(undefined)).toEqual({});
  });

  it("accepts Cloudflare Access-style headers", () => {
    const headers = parseCustomHeaders(
      JSON.stringify({
        "CF-Access-Client-Id": "client-id-placeholder",
        "CF-Access-Client-Secret": "client-secret-placeholder",
      }),
    );

    expect(headers).toEqual({
      "CF-Access-Client-Id": "client-id-placeholder",
      "CF-Access-Client-Secret": "client-secret-placeholder",
    });
  });

  it("rejects malformed JSON without attaching cause or leaking raw input", () => {
    const secretRaw = '{"Authorization":"Bearer top-secret-token"';
    let caught: unknown;
    try {
      parseCustomHeaders(secretRaw);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const err = caught as Error & { cause?: unknown };
    expect(err.message).toMatch(/must be valid JSON/);
    expect(err.message).not.toContain("top-secret-token");
    expect(err.cause).toBeUndefined();
  });

  it("rejects an empty string when configured", () => {
    expect(() => parseCustomHeaders("")).toThrow(/must be valid JSON/);
  });

  it("rejects arrays", () => {
    expect(() => parseCustomHeaders("[]")).toThrow(/must be a JSON object/);
  });

  it("rejects non-object JSON", () => {
    expect(() => parseCustomHeaders('"header-value"')).toThrow(/must be a JSON object/);
  });

  it("rejects non-string values", () => {
    expect(() => parseCustomHeaders(JSON.stringify({ "X-Custom-Header": 123 }))).toThrow(
      /only string header values/,
    );
  });

  it("rejects empty header names", () => {
    expect(() => parseCustomHeaders(JSON.stringify({ "": "value" }))).toThrow(/empty header name/);
  });

  it("rejects reserved header names case-insensitively", () => {
    expect(() => parseCustomHeaders(JSON.stringify({ "X-API-Key": "override" }))).toThrow(
      /cannot override reserved header/,
    );
    expect(() => parseCustomHeaders(JSON.stringify({ "Content-Type": "text/plain" }))).toThrow(
      /cannot override reserved header/,
    );
    expect(() => parseCustomHeaders(JSON.stringify({ ACCEPT: "text/plain" }))).toThrow(
      /cannot override reserved header/,
    );
  });
});

describe("normalizeDokployBaseUrl", () => {
  it("normalizes trailing slashes, /api suffixes, subpaths, host case, and default ports", () => {
    expect(normalizeDokployBaseUrl("https://panel.example.com", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("  https://panel.example.com/  ", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/api", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/api/", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/api///", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/api-v2", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api-v2/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/subpath", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/subpath/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/subpath/api/", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/subpath/api",
    );
    expect(normalizeDokployBaseUrl("https://panel.example.com/subpath/../api", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("HTTPS://PANEL.EXAMPLE.COM:443/api/", "DOKPLOY_URL")).toBe(
      "https://panel.example.com/api",
    );
    expect(normalizeDokployBaseUrl("http://127.0.0.1:13000", "DOKPLOY_FALLBACK_URL")).toBe(
      "http://127.0.0.1:13000/api",
    );
  });

  it("rejects invalid schemes, credentials, query strings, hashes, and never leaks raw URL", () => {
    const cases = [
      "   ",
      "not-a-url-secret-123",
      "ftp://panel.example.com/secret-path",
      "file:///etc/passwd",
      "https://user:super-secret@panel.example.com",
      "https://panel.example.com?token=super-secret",
      "https://panel.example.com#super-secret",
    ];

    for (const raw of cases) {
      let caught: unknown;
      try {
        normalizeDokployBaseUrl(raw, "DOKPLOY_URL");
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Error);
      const err = caught as Error & { cause?: unknown };
      expect(err.message).toContain("DOKPLOY_URL");
      expect(err.message).not.toContain("super-secret");
      expect(err.message).not.toContain("secret-123");
      expect(err.message).not.toContain("secret-path");
      expect(err.cause).toBeUndefined();
    }
  });
});

describe("isLoopbackUrl", () => {
  it("recognizes IPv4, IPv6, IPv4-mapped IPv6, and localhost variants", () => {
    const loopbackUrls = [
      "http://127.0.0.1:13000/api",
      "http://127.0.1.1:3000/api",
      "http://127.255.255.254:13000/api",
      "http://[::1]:13000/api",
      "http://[0:0:0:0:0:0:0:1]:13000/api",
      "http://[::ffff:7f00:1]:13000/api",
      "http://[::ffff:127.0.0.1]:13000/api",
      "http://localhost:13000/api",
      "http://sub.localhost:13000/api",
      "http://localhost.:13000/api",
      "http://LOCALHOST:13000/api",
    ];

    for (const url of loopbackUrls) {
      expect(isLoopbackUrl(url)).toBe(true);
    }
  });

  it("rejects non-loopback and malformed URLs", () => {
    const nonLoopbackUrls = [
      "https://panel.example.com/api",
      "http://192.0.2.10:3000/api",
      "http://128.0.0.1:3000/api",
      "http://localhost.example.com/api",
      "http://notlocalhost:3000/api",
      "http://[::2]:3000/api",
      "http://[::ffff:c000:201]:3000/api",
      "not-a-url",
    ];

    for (const url of nonLoopbackUrls) {
      expect(isLoopbackUrl(url)).toBe(false);
    }
  });
});

describe("parsePositiveInt", () => {
  it("falls back on undefined or whitespace and accepts valid 32-bit positive integers", () => {
    expect(parsePositiveInt(undefined, 30_000, "DOKPLOY_TIMEOUT")).toBe(30_000);
    expect(parsePositiveInt("", 30_000, "DOKPLOY_TIMEOUT")).toBe(30_000);
    expect(parsePositiveInt("   ", 30_000, "DOKPLOY_TIMEOUT")).toBe(30_000);
    expect(parsePositiveInt("1", 30_000, "DOKPLOY_TIMEOUT")).toBe(1);
    expect(parsePositiveInt(" 15000 ", 30_000, "DOKPLOY_TIMEOUT")).toBe(15_000);
    expect(parsePositiveInt("2147483647", 30_000, "DOKPLOY_TIMEOUT")).toBe(2_147_483_647);
  });

  it("rejects non-numeric, zero, negative, and overflowing values without leaking input", () => {
    for (const bad of ["30000ms", "0", "-10", "1.5", "2147483648", "99999999999999"]) {
      let caught: unknown;
      try {
        parsePositiveInt(bad, 30_000, "DOKPLOY_TIMEOUT");
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Error);
      const err = caught as Error & { cause?: unknown };
      expect(err.message).toContain("DOKPLOY_TIMEOUT");
      expect(err.message).not.toContain(bad);
      expect(err.cause).toBeUndefined();
    }
  });
});

describe("getClientConfig", () => {
  const ENV_KEYS = [
    "DOKPLOY_URL",
    "DOKPLOY_FALLBACK_URL",
    "DOKPLOY_API_KEY",
    "DOKPLOY_CUSTOM_HEADERS",
    "DOKPLOY_TIMEOUT",
    "DOKPLOY_REDACT_ENV",
    "DOKPLOY_REDACT_FIELDS",
  ] as const;
  const original = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      original.set(key, process.env[key]);
    }
    process.env.DOKPLOY_URL = "https://dokploy.example";
    process.env.DOKPLOY_API_KEY = "test-key";
    delete process.env.DOKPLOY_FALLBACK_URL;
    delete process.env.DOKPLOY_CUSTOM_HEADERS;
    delete process.env.DOKPLOY_TIMEOUT;
    delete process.env.DOKPLOY_REDACT_ENV;
    delete process.env.DOKPLOY_REDACT_FIELDS;
    ConfigManager.resetInstance();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = original.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    ConfigManager.resetInstance();
  });

  function loadConfigCapturingLogs() {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      const config = getClientConfig();
      return { config, logs: consoleError.mock.calls.map((call) => String(call[0])) };
    } finally {
      consoleError.mockRestore();
    }
  }

  it("adds no custom fields, normalizes dokployUrl, and logs nothing by default", () => {
    const { config, logs } = loadConfigCapturingLogs();

    expect(config.dokployUrl).toBe("https://dokploy.example/api");
    expect(config.fallbackUrl).toBeUndefined();
    expect(config.timeout).toBe(30_000);
    expect(config.extraRedactFields).toEqual([]);
    expect(config).not.toHaveProperty("redactEnv");
    expect(logs).toEqual([]);
  });

  it("trims DOKPLOY_API_KEY and rejects whitespace-only values", () => {
    process.env.DOKPLOY_API_KEY = "  trimmed-api-key \n";
    expect(loadConfigCapturingLogs().config.authToken).toBe("trimmed-api-key");

    ConfigManager.resetInstance();
    process.env.DOKPLOY_API_KEY = "   \t ";
    expect(() => getClientConfig()).toThrow(/DOKPLOY_API_KEY is not defined/);
  });

  it("handles DOKPLOY_FALLBACK_URL empty, loopback, duplicate, and plaintext non-loopback", () => {
    process.env.DOKPLOY_FALLBACK_URL = "   ";
    let result = loadConfigCapturingLogs();
    expect(result.config.fallbackUrl).toBeUndefined();
    expect(result.logs).toEqual([]);

    ConfigManager.resetInstance();
    process.env.DOKPLOY_FALLBACK_URL = "http://127.0.0.1:13000";
    result = loadConfigCapturingLogs();
    expect(result.config.fallbackUrl).toBe("http://127.0.0.1:13000/api");
    expect(result.logs).toEqual([]);

    ConfigManager.resetInstance();
    process.env.DOKPLOY_FALLBACK_URL = "HTTPS://DOKPLOY.EXAMPLE:443/api///";
    result = loadConfigCapturingLogs();
    expect(result.config.fallbackUrl).toBeUndefined();
    expect(result.logs).toHaveLength(1);
    expect(JSON.parse(result.logs[0] ?? "{}").level).toBe("warn");
    expect(result.logs[0]).not.toContain("dokploy.example");

    ConfigManager.resetInstance();
    process.env.DOKPLOY_FALLBACK_URL = "http://192.0.2.55:3000";
    result = loadConfigCapturingLogs();
    expect(result.config.fallbackUrl).toBe("http://192.0.2.55:3000/api");
    expect(result.logs).toHaveLength(1);
    expect(JSON.parse(result.logs[0] ?? "{}").level).toBe("warn");
    expect(result.logs[0]).not.toContain("192.0.2.55");
  });

  it("validates DOKPLOY_TIMEOUT strictly", () => {
    process.env.DOKPLOY_TIMEOUT = "5000";
    expect(loadConfigCapturingLogs().config.timeout).toBe(5000);

    ConfigManager.resetInstance();
    process.env.DOKPLOY_TIMEOUT = "30000ms";
    expect(() => getClientConfig()).toThrow(/DOKPLOY_TIMEOUT/);
  });

  it("treats DOKPLOY_REDACT_FIELDS as additions to the baseline", () => {
    process.env.DOKPLOY_REDACT_FIELDS = " note , internalRef ,, ";
    const { config } = loadConfigCapturingLogs();

    expect(config.extraRedactFields).toEqual(["note", "internalRef"]);
    expect(
      redactSensitive(
        { env: "A=1", password: "p", note: "n", name: "web" },
        config.extraRedactFields,
      ),
    ).toEqual({ env: "A=[REDACTED]", password: "[REDACTED]", note: "[REDACTED]", name: "web" });
  });

  it("ignores DOKPLOY_REDACT_ENV=false and warns once without logging any value", () => {
    for (const value of ["false", "0", "no", "off", ""]) {
      ConfigManager.resetInstance();
      process.env.DOKPLOY_REDACT_ENV = value;
      const { config, logs } = loadConfigCapturingLogs();
      getClientConfig();

      expect(config).not.toHaveProperty("redactEnv");
      expect(logs).toHaveLength(1);
      const entry = JSON.parse(logs[0] ?? "{}");
      expect(entry.level).toBe("warn");
      expect(entry.message).toBe(
        "DOKPLOY_REDACT_ENV=false is ignored: response redaction cannot be disabled in this build",
      );
      expect(entry.context).toEqual({ service: "Config" });
      expect(logs[0]).not.toContain("test-key");
    }
  });

  it("does not warn when DOKPLOY_REDACT_ENV asks for redaction", () => {
    process.env.DOKPLOY_REDACT_ENV = "true";
    expect(loadConfigCapturingLogs().logs).toEqual([]);
  });
});
