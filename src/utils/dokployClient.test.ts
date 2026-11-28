import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  type AxiosAdapter,
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { getApiFailureMeta } from "./apiErrors.js";
import type { Config } from "./clientConfig.js";
import { createApiClient } from "./dokployClient.js";

const PRIMARY_BASE = "https://panel.example.com/api";
const FALLBACK_BASE = "http://127.0.0.1:13000/api";
const API_KEY = "test-api-key-secret-value";
const CUSTOM_COOKIE = "cf_clearance=secret-cookie-value";

interface RecordedRequest {
  method: string;
  baseURL: string | undefined;
  url: string | undefined;
  headers: Record<string, string | undefined>;
  proxy: unknown;
  maxRedirects: number | undefined;
  allowAbsoluteUrls: boolean | undefined;
  redact: string[] | undefined;
  maxContentLength: number | undefined;
  hasSignal: boolean;
}

interface MockHttpReply {
  status: number;
  headers?: Record<string, string>;
  data?: unknown;
}

type MockHandler = (
  req: RecordedRequest,
  rawConfig: InternalAxiosRequestConfig,
) => Promise<MockHttpReply> | MockHttpReply;

function makeConfig(overrides: Partial<Config> = {}): Config {
  return {
    dokployUrl: PRIMARY_BASE,
    fallbackUrl: FALLBACK_BASE,
    authToken: API_KEY,
    customHeaders: {
      "CF-Access-Client-Id": "cf-id-secret",
      Cookie: CUSTOM_COOKIE,
    },
    timeout: 30_000,
    retryAttempts: 3,
    retryDelay: 1_000,
    extraRedactFields: [],
    ...overrides,
  };
}

function makeTransportError(code: string, extra: Record<string, unknown> = {}): AxiosError {
  const err = new AxiosError(
    `transport failure ${code} with secret ${API_KEY} at ${PRIMARY_BASE}`,
    code,
  );
  Object.assign(err, { request: {}, ...extra });
  return err;
}

function createMockHarness(handler: MockHandler) {
  const calls: RecordedRequest[] = [];

  const adapter: AxiosAdapter = async (config) => {
    const hdrs = AxiosHeaders.from(config.headers);
    const recorded: RecordedRequest = {
      method: (config.method ?? "GET").toUpperCase(),
      baseURL: config.baseURL,
      url: config.url,
      headers: {
        "x-api-key": hdrs.get("x-api-key") as string | undefined,
        accept: hdrs.get("accept") as string | undefined,
        "content-type": hdrs.get("content-type") as string | undefined,
        "cf-access-client-id": hdrs.get("cf-access-client-id") as string | undefined,
        cookie: hdrs.get("cookie") as string | undefined,
      },
      proxy: config.proxy,
      maxRedirects: config.maxRedirects,
      allowAbsoluteUrls: config.allowAbsoluteUrls,
      redact: config.redact,
      maxContentLength: config.maxContentLength,
      hasSignal: config.signal !== undefined,
    };
    calls.push(recorded);

    const reply = await handler(recorded, config);
    const response: AxiosResponse = {
      status: reply.status,
      statusText: String(reply.status),
      headers: new AxiosHeaders(reply.headers ?? {}),
      data: reply.data ?? "",
      config,
      request: {},
    };

    const validateStatus =
      config.validateStatus ?? ((status: number) => status >= 200 && status < 300);
    if (!validateStatus(reply.status)) {
      throw new AxiosError(
        `Request failed with status code ${reply.status} (${API_KEY})`,
        reply.status >= 400 && reply.status < 500
          ? AxiosError.ERR_BAD_REQUEST
          : AxiosError.ERR_BAD_RESPONSE,
        config,
        {},
        response,
      );
    }

    return response;
  };

  return { calls, adapter };
}

function verifiedFallbackReply(req: RecordedRequest): MockHttpReply | undefined {
  if (req.baseURL !== FALLBACK_BASE) {
    return undefined;
  }
  if (req.method === "GET" && req.url === "/health" && req.headers["x-api-key"] === undefined) {
    return { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } };
  }
  if (
    req.method === "GET" &&
    req.url === "/project.all" &&
    req.headers["x-api-key"] === undefined
  ) {
    return {
      status: 401,
      headers: { "content-type": "application/json" },
      data: { message: "Unauthorized" },
    };
  }
  return undefined;
}

describe("createApiClient (dokployClient)", () => {
  let consoleErrorSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  function capturedLogs(): string[] {
    return consoleErrorSpy.mock.calls.map((call) => String(call[0]));
  }

  it("has zero overhead and does not probe or override non-JSON 404 when fallbackUrl is unset", async () => {
    const { calls, adapter } = createMockHarness((req) => {
      if (req.url === "/ok") {
        return { status: 200, headers: { "content-type": "application/json" }, data: { ok: 1 } };
      }
      if (req.url === "/empty") {
        return { status: 204, headers: {}, data: "" };
      }
      if (req.url === "/empty-200") {
        return { status: 200, headers: {}, data: "" };
      }
      if (req.url === "/html-200") {
        return {
          status: 200,
          headers: { "content-type": "text/html" },
          data: "<html>Login</html>",
        };
      }
      return { status: 404, headers: { "content-type": "text/html" }, data: "<html>404</html>" };
    });

    const client = createApiClient(makeConfig({ fallbackUrl: undefined }), { adapter });

    expect((await client.get("/ok")).data).toEqual({ ok: 1 });
    expect((await client.get("/empty")).status).toBe(204);
    expect((await client.get("/empty-200")).status).toBe(200);
    expect(calls).toHaveLength(3);

    let err404: unknown;
    try {
      await client.get("/missing");
    } catch (error) {
      err404 = error;
    }
    expect((err404 as AxiosError).response?.status).toBe(404);
    expect(getApiFailureMeta(err404)).toBeUndefined();
    expect(calls).toHaveLength(4); // No probePrimary call!

    let errHtml: unknown;
    try {
      await client.get("/html-200");
    } catch (error) {
      errHtml = error;
    }
    expect(getApiFailureMeta(errHtml)?.category).toBe("edge-blocked");
  });

  it("has zero probe overhead on healthy primary for both GET and POST when fallbackUrl is configured", async () => {
    const { calls, adapter } = createMockHarness(() => ({
      status: 200,
      headers: { "content-type": "application/json" },
      data: { ok: true },
    }));

    const client = createApiClient(makeConfig(), { adapter });

    await client.get("/project.all");
    await client.post("/compose.deploy", { composeId: "c1" });

    expect(calls).toHaveLength(2);
    expect(calls.every((call) => call.baseURL === PRIMARY_BASE)).toBe(true);
    expect(client.getActiveEndpoint()).toBe("primary");
  });

  it("fails over GET requests across transport, TLS, timeout, reset, gateway 5xx, 3xx, 200 HTML, and confirmed WAF 403/404", async () => {
    const primaryFailureScenarios: Array<{
      name: string;
      failPrimary: (req: RecordedRequest) => MockHttpReply;
    }> = [
      {
        name: "ECONNREFUSED",
        failPrimary: () => {
          throw makeTransportError("ECONNREFUSED");
        },
      },
      {
        name: "ConnectionRefused",
        failPrimary: () => {
          throw makeTransportError("ConnectionRefused");
        },
      },
      {
        name: "CERT_HAS_EXPIRED",
        failPrimary: () => {
          throw makeTransportError("CERT_HAS_EXPIRED");
        },
      },
      {
        name: "ETIMEDOUT",
        failPrimary: () => {
          throw makeTransportError("ETIMEDOUT");
        },
      },
      {
        name: "ECONNRESET",
        failPrimary: () => {
          throw makeTransportError("ECONNRESET");
        },
      },
      {
        name: "502",
        failPrimary: () => ({
          status: 502,
          headers: { "content-type": "text/html" },
          data: "Bad Gateway",
        }),
      },
      {
        name: "503",
        failPrimary: () => ({
          status: 503,
          headers: { "content-type": "text/plain" },
          data: "Unavailable",
        }),
      },
      {
        name: "504",
        failPrimary: () => ({
          status: 504,
          headers: { "content-type": "text/plain" },
          data: "Timeout",
        }),
      },
      {
        name: "302 redirect",
        failPrimary: () => ({ status: 302, headers: { location: "/login" }, data: "" }),
      },
      {
        name: "200 text/html",
        failPrimary: () => ({
          status: 200,
          headers: { "content-type": "text/html" },
          data: "<html>Sign in</html>",
        }),
      },
      {
        name: "confirmed WAF non-JSON 403",
        failPrimary: () => ({
          status: 403,
          headers: { "content-type": "text/html" },
          data: "<html>WAF Forbidden</html>",
        }),
      },
      {
        name: "confirmed WAF non-JSON 404",
        failPrimary: () => ({
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Edge 404</html>",
        }),
      },
    ];

    for (const scenario of primaryFailureScenarios) {
      const { adapter } = createMockHarness((req) => {
        const fbProbe = verifiedFallbackReply(req);
        if (fbProbe) return fbProbe;
        if (req.baseURL === FALLBACK_BASE) {
          return {
            status: 200,
            headers: { "content-type": "application/json" },
            data: { via: "fallback", scenario: scenario.name },
          };
        }
        return scenario.failPrimary(req);
      });

      const client = createApiClient(makeConfig(), { adapter });
      const res = await client.get<{ via: string }>("/application.all");
      expect(res.data.via).toBe("fallback");
      expect(client.getActiveEndpoint()).toBe("fallback");
    }
  });

  it("does NOT fail over on non-JSON 404 when probePrimary confirms Dokploy is reachable", async () => {
    const { calls, adapter } = createMockHarness((req) => {
      if (req.baseURL === PRIMARY_BASE && req.url === "/project.all" && !req.headers["x-api-key"]) {
        return {
          status: 401,
          headers: { "content-type": "application/json" },
          data: { message: "Unauthorized" },
        };
      }
      if (req.baseURL === PRIMARY_BASE && req.url === "/missing.route") {
        return {
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Next.js 404</html>",
        };
      }
      throw new Error("fallback should never be called");
    });

    const client = createApiClient(makeConfig(), { adapter });
    let caught: unknown;
    try {
      await client.get("/missing.route");
    } catch (error) {
      caught = error;
    }

    expect((caught as AxiosError).response?.status).toBe(404);
    expect(getApiFailureMeta(caught)).toBeUndefined();
    expect(calls.some((call) => call.baseURL === FALLBACK_BASE)).toBe(false);
    expect(client.getActiveEndpoint()).toBe("primary");
  });

  it("never fails over on real Dokploy JSON error responses", async () => {
    for (const status of [400, 401, 403, 404, 409, 412, 422, 500]) {
      const { calls, adapter } = createMockHarness((req) => {
        if (req.baseURL === FALLBACK_BASE) {
          throw new Error("fallback must not be called");
        }
        return {
          status,
          headers: { "content-type": "application/json" },
          data: { message: `dokploy error ${status}` },
        };
      });

      const client = createApiClient(makeConfig(), { adapter });
      let caught: unknown;
      try {
        await client.get("/project.one");
      } catch (error) {
        caught = error;
      }

      expect((caught as AxiosError).response?.status).toBe(status);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.baseURL).toBe(PRIMARY_BASE);
    }
  });

  it("blocks credentials from foreign services occupying the fallback port", async () => {
    const foreignReplies: Array<{ name: string; reply: (req: RecordedRequest) => MockHttpReply }> =
      [
        {
          name: "404 everywhere",
          reply: () => ({
            status: 404,
            headers: { "content-type": "text/plain" },
            data: "Not Found",
          }),
        },
        {
          name: "dokploy-mcp --http health shape",
          reply: (req) =>
            req.url === "/health"
              ? {
                  status: 200,
                  headers: { "content-type": "application/json" },
                  data: { status: "ok" },
                }
              : { status: 404, headers: { "content-type": "text/plain" }, data: "404" },
        },
        {
          name: "302 redirect on fallback",
          reply: () => ({ status: 302, headers: { location: "/login" }, data: "" }),
        },
        {
          name: "valid /health but wrong /project.all status",
          reply: (req) =>
            req.url === "/health"
              ? { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } }
              : { status: 200, headers: { "content-type": "application/json" }, data: [] },
        },
        {
          name: "200 text/html SPA dev server",
          reply: () => ({
            status: 200,
            headers: { "content-type": "text/html" },
            data: "<!doctype html><html></html>",
          }),
        },
        {
          name: "one mismatched HTTP response and one network error",
          reply: (req) => {
            if (req.url === "/health") {
              return { status: 404, headers: { "content-type": "text/plain" }, data: "missing" };
            }
            throw makeTransportError("ETIMEDOUT");
          },
        },
      ];

    for (const scenario of foreignReplies) {
      const { calls, adapter } = createMockHarness((req) => {
        if (req.baseURL === PRIMARY_BASE) {
          throw makeTransportError("ECONNREFUSED");
        }
        return scenario.reply(req);
      });

      const client = createApiClient(makeConfig(), { adapter });
      let caught: unknown;
      try {
        await client.get("/project.all");
      } catch (error) {
        caught = error;
      }

      expect(getApiFailureMeta(caught)?.category).toBe("fallback-unverified");
      const fallbackCalls = calls.filter((call) => call.baseURL === FALLBACK_BASE);
      expect(fallbackCalls.length).toBeGreaterThan(0);
      for (const call of fallbackCalls) {
        expect(call.headers["x-api-key"]).toBeUndefined();
        expect(call.headers["cf-access-client-id"]).toBeUndefined();
        expect(call.headers.cookie).toBeUndefined();
      }
    }
  });

  it("isolates custom headers, enforces security options, and supports setAuthToken/clearAuthToken on both endpoints", async () => {
    let primaryDown = false;
    const { calls, adapter } = createMockHarness((req) => {
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE && primaryDown) {
        throw makeTransportError("ECONNREFUSED");
      }
      return { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } };
    });

    const client = createApiClient(makeConfig(), { adapter });

    // Primary initial call
    await client.get("/p1");
    expect(calls[0]?.headers["x-api-key"]).toBe(API_KEY);
    expect(calls[0]?.headers["cf-access-client-id"]).toBe("cf-id-secret");
    expect(calls[0]?.headers.cookie).toBe(CUSTOM_COOKIE);
    expect(calls[0]?.proxy).toBeUndefined();
    expect(calls[0]?.maxRedirects).toBe(0);
    expect(calls[0]?.allowAbsoluteUrls).toBe(false);
    expect(calls[0]?.redact).toEqual(
      expect.arrayContaining([
        "x-api-key",
        "authorization",
        "cookie",
        "CF-Access-Client-Id",
        "Cookie",
      ]),
    );

    // Update token and call primary
    client.setAuthToken("rotated-api-key");
    await client.get("/p2");
    expect(calls[1]?.headers["x-api-key"]).toBe("rotated-api-key");

    // Trigger failover to fallback and verify header isolation + loopback proxy:false
    primaryDown = true;
    await client.get("/p3");
    const fbWorkCall = calls.find((c) => c.baseURL === FALLBACK_BASE && c.url === "/p3");
    expect(fbWorkCall).toBeDefined();
    expect(fbWorkCall?.headers["x-api-key"]).toBe("rotated-api-key");
    expect(fbWorkCall?.headers["cf-access-client-id"]).toBeUndefined();
    expect(fbWorkCall?.headers.cookie).toBeUndefined();
    expect(fbWorkCall?.proxy).toBe(false);
    expect(fbWorkCall?.maxRedirects).toBe(0);
    expect(fbWorkCall?.allowAbsoluteUrls).toBe(false);
    expect(fbWorkCall?.redact).toEqual(["x-api-key", "authorization", "cookie"]);

    // Verify probes had no x-api-key, no content-type, signal set, maxContentLength 64 KiB
    const fbProbes = calls.filter(
      (c) => c.baseURL === FALLBACK_BASE && (c.url === "/health" || c.url === "/project.all"),
    );
    expect(fbProbes).toHaveLength(2);
    for (const probe of fbProbes) {
      expect(probe.headers["x-api-key"]).toBeUndefined();
      expect(probe.headers["content-type"]).toBeUndefined();
      expect(probe.headers["cf-access-client-id"]).toBeUndefined();
      expect(probe.headers.cookie).toBeUndefined();
      expect(probe.proxy).toBe(false);
      expect(probe.maxContentLength).toBe(64 * 1024);
      expect(probe.hasSignal).toBe(true);
    }

    // Clear token and verify both fallback and primary omit x-api-key
    client.clearAuthToken();
    await client.get("/p4");
    const fbNoAuth = calls.find((c) => c.baseURL === FALLBACK_BASE && c.url === "/p4");
    expect(fbNoAuth?.headers["x-api-key"]).toBeUndefined();
  });

  it("enforces POST mutation safety: allows pre-connect/TLS/3xx/confirmed-WAF failover and fails closed on ambiguous errors", async () => {
    // Pre-connect / TLS / 3xx / confirmed WAF 404 allow immediate POST failover
    for (const failPrimary of [
      () => {
        throw makeTransportError("ECONNREFUSED");
      },
      () => {
        throw makeTransportError("DEPTH_ZERO_SELF_SIGNED_CERT");
      },
      (): MockHttpReply => ({ status: 302, headers: { location: "/login" }, data: "" }),
      (): MockHttpReply => ({
        status: 404,
        headers: { "content-type": "text/html" },
        data: "<html>WAF</html>",
      }),
    ]) {
      const { adapter } = createMockHarness((req) => {
        const fbProbe = verifiedFallbackReply(req);
        if (fbProbe) return fbProbe;
        if (req.baseURL === FALLBACK_BASE) {
          return {
            status: 200,
            headers: { "content-type": "application/json" },
            data: { ok: "fb" },
          };
        }
        return failPrimary();
      });

      const client = createApiClient(makeConfig(), { adapter });
      const res = await client.post<{ ok: string }>("/compose.deploy", { composeId: "c1" });
      expect(res.data.ok).toBe("fb");
    }

    // Ambiguous post-delivery failures MUST fail closed on attempt 1, then probePrimary switches attempt 2
    for (const failPrimary of [
      () => {
        throw makeTransportError("ECONNRESET");
      },
      () => {
        throw makeTransportError("ECONNABORTED");
      },
      () => {
        throw makeTransportError("ETIMEDOUT");
      },
      (): MockHttpReply => ({
        status: 503,
        headers: { "content-type": "text/plain" },
        data: "503",
      }),
      (): MockHttpReply => ({
        status: 200,
        headers: { "content-type": "text/html" },
        data: "<html>WAF</html>",
      }),
    ]) {
      const { calls, adapter } = createMockHarness((req) => {
        const fbProbe = verifiedFallbackReply(req);
        if (fbProbe) return fbProbe;
        if (req.baseURL === FALLBACK_BASE) {
          return {
            status: 200,
            headers: { "content-type": "application/json" },
            data: { ok: "attempt2" },
          };
        }
        return failPrimary();
      });

      const client = createApiClient(makeConfig(), { adapter });

      // Attempt 1 must fail closed without touching fallback
      let failed = false;
      try {
        await client.post("/compose/deploy/exact", { composeId: "c1" });
      } catch {
        failed = true;
      }
      expect(failed).toBe(true);
      expect(calls.some((call) => call.baseURL === FALLBACK_BASE)).toBe(false);

      // Attempt 2 sees primarySuspect=true -> probes primary -> switches safely to fallback!
      const res2 = await client.post<{ ok: string }>("/compose/deploy/exact", { composeId: "c1" });
      expect(res2.data.ok).toBe("attempt2");
      expect(client.getActiveEndpoint()).toBe("fallback");
    }
  });

  it("handles sticky backoff (60s..600s + reset), TTL=0 verification, single-flight, epoch race, and no ping-pong", async () => {
    let currentTime = 1_000;
    let primaryDown = true;
    let fallbackDown = false;

    const { calls, adapter } = createMockHarness((req) => {
      if (req.baseURL === PRIMARY_BASE) {
        if (primaryDown) {
          throw makeTransportError("ECONNREFUSED");
        }
        if (req.url === "/project.all" && !req.headers["x-api-key"]) {
          return {
            status: 401,
            headers: { "content-type": "application/json" },
            data: { message: "Unauthorized" },
          };
        }
        return {
          status: 200,
          headers: { "content-type": "application/json" },
          data: { via: "primary" },
        };
      }

      if (fallbackDown) {
        throw makeTransportError("ECONNREFUSED");
      }
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        data: { via: "fallback" },
      };
    });

    const client = createApiClient(makeConfig(), {
      adapter,
      now: () => currentTime,
      initialStickyMs: 60_000,
      maxStickyMs: 600_000,
    });

    // t=1_000: primary fails -> enters sticky 60_000 (until 61_000)
    expect((await client.get<{ via: string }>("/a")).data.via).toBe("fallback");
    const healthCountAfter1 = calls.filter(
      (c) => c.baseURL === FALLBACK_BASE && c.url === "/health",
    ).length;
    expect(healthCountAfter1).toBe(1);

    // t=30_000: still inside sticky -> TTL=0 re-verifies fallback, does NOT probe primary
    currentTime = 30_000;
    const primaryCallsBefore = calls.filter((c) => c.baseURL === PRIMARY_BASE).length;
    expect((await client.get<{ via: string }>("/b")).data.via).toBe("fallback");
    expect(calls.filter((c) => c.baseURL === PRIMARY_BASE).length).toBe(primaryCallsBefore);
    expect(calls.filter((c) => c.baseURL === FALLBACK_BASE && c.url === "/health").length).toBe(2);

    // Backoff schedule: 60s -> 120s -> 240s -> 480s -> 600s (capped)
    const expectedWindows = [120_000, 240_000, 480_000, 600_000, 600_000];
    let expiry = 61_000;
    for (const nextWindow of expectedWindows) {
      currentTime = expiry;
      await client.get("/backoff-step");
      // Just before next expiry, primary is NOT probed
      const pBefore = calls.filter((c) => c.baseURL === PRIMARY_BASE).length;
      currentTime = expiry + nextWindow - 1;
      await client.get("/still-sticky");
      expect(calls.filter((c) => c.baseURL === PRIMARY_BASE).length).toBe(pBefore);
      expiry += nextWindow;
    }

    // Primary recovers at expiry -> resets backoff back to 60_000
    primaryDown = false;
    currentTime = expiry;
    expect((await client.get<{ via: string }>("/recovered")).data.via).toBe("primary");
    expect(client.getActiveEndpoint()).toBe("primary");

    // Fail primary again -> should start back at 60_000 (not 600_000)
    primaryDown = true;
    currentTime += 1_000;
    const resetStart = currentTime;
    await client.get("/fail-again");
    const pCountAtReset = calls.filter((c) => c.baseURL === PRIMARY_BASE).length;
    currentTime = resetStart + 60_000;
    await client.get("/check-reset-window");
    expect(calls.filter((c) => c.baseURL === PRIMARY_BASE).length).toBe(pCountAtReset + 1);

    // Both primary and fallback down: no ping-pong loop (at most 1 attempt per role)
    fallbackDown = true;
    currentTime += 1_000;
    const callsBeforeBothDown = calls.length;
    let bothFailed = false;
    try {
      await client.get("/both-down");
    } catch {
      bothFailed = true;
    }
    expect(bothFailed).toBe(true);
    const deltaCalls = calls.slice(callsBeforeBothDown);
    const workingFallbackCalls = deltaCalls.filter(
      (c) => c.baseURL === FALLBACK_BASE && c.url === "/both-down",
    );
    const workingPrimaryCalls = deltaCalls.filter(
      (c) => c.baseURL === PRIMARY_BASE && c.url === "/both-down",
    );
    expect(workingFallbackCalls.length).toBeLessThanOrEqual(1);
    expect(workingPrimaryCalls.length).toBeLessThanOrEqual(1);
  });

  it("deduplicates concurrent probes via single-flight and protects against stale probe races", async () => {
    let releaseFallbackProbes!: () => void;
    const probeGate = new Promise<void>((resolve) => {
      releaseFallbackProbes = resolve;
    });

    const { calls, adapter } = createMockHarness(async (req) => {
      if (req.baseURL === PRIMARY_BASE) {
        throw makeTransportError("ECONNREFUSED");
      }
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) {
        await probeGate;
        return fbProbe;
      }
      return { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } };
    });

    const client = createApiClient(makeConfig(), { adapter });
    const p1 = client.get("/c1");
    const p2 = client.get("/c2");
    const p3 = client.get("/c3");

    await Promise.resolve();
    await Promise.resolve();
    releaseFallbackProbes();

    const results = await Promise.all([p1, p2, p3]);
    expect(results.every((r) => r.status === 200)).toBe(true);

    // All 3 concurrent failures shared 1 single-flight fallback verification pair!
    expect(calls.filter((c) => c.baseURL === FALLBACK_BASE && c.url === "/health")).toHaveLength(1);
    expect(
      calls.filter((c) => c.baseURL === FALLBACK_BASE && c.url === "/project.all"),
    ).toHaveLength(1);
  });

  it("protects against stale probe races via epoch guards and handles fallback TOCTOU safely", async () => {
    // 1. Fallback passes verification then returns 200 text/html on working request:
    //    GET drops sticky and tries primary; POST fails closed with fallback-unverified.
    let currentTime = 1_000;
    const primaryFails = true;
    const { calls, adapter } = createMockHarness((req) => {
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE) {
        if (primaryFails) {
          throw makeTransportError("ECONNREFUSED");
        }
        return { status: 200, headers: { "content-type": "application/json" }, data: { ok: "p" } };
      }
      // Working request to fallback returns unexpected HTML (TOCTOU)
      return {
        status: 200,
        headers: { "content-type": "text/html" },
        data: "<html>Wrong App</html>",
      };
    });

    const client = createApiClient(makeConfig(), { adapter, now: () => currentTime });

    // Primary fails -> fallback verified -> working GET returns 200 HTML -> primary already attempted -> throws fallback-unverified
    let errGet: unknown;
    try {
      await client.get("/toctou-get");
    } catch (error) {
      errGet = error;
    }
    expect(getApiFailureMeta(errGet)?.category).toBe("fallback-unverified");
    expect(client.getActiveEndpoint()).toBe("primary");

    // Enter sticky fallback cleanly on a normal client, then simulate TOCTOU on POST vs GET
    let workingFallbackReturnsHtml = false;
    let primaryHealthyNow = false;
    const { adapter: toctouAdapter } = createMockHarness((req) => {
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE) {
        if (!primaryHealthyNow) {
          throw makeTransportError("ECONNREFUSED");
        }
        return { status: 200, headers: { "content-type": "application/json" }, data: { via: "p" } };
      }
      if (workingFallbackReturnsHtml) {
        return {
          status: 200,
          headers: { "content-type": "text/html" },
          data: "<html>hijack</html>",
        };
      }
      return { status: 200, headers: { "content-type": "application/json" }, data: { via: "fb" } };
    });

    const stickyClient = createApiClient(makeConfig(), {
      adapter: toctouAdapter,
      now: () => currentTime,
    });
    expect((await stickyClient.get<{ via: string }>("/warm")).data.via).toBe("fb");
    expect(stickyClient.getActiveEndpoint()).toBe("fallback");

    // POST on sticky fallback receiving 200 HTML must fail closed with fallback-unverified (no retry to primary)
    workingFallbackReturnsHtml = true;
    primaryHealthyNow = true;
    let errPost: unknown;
    try {
      await stickyClient.post("/mutate", { x: 1 });
    } catch (error) {
      errPost = error;
    }
    expect(getApiFailureMeta(errPost)?.category).toBe("fallback-unverified");
    expect(stickyClient.getActiveEndpoint()).toBe("primary");

    // Re-enter sticky fallback, then GET receiving 200 HTML drops sticky and falls back to healthy primary
    workingFallbackReturnsHtml = false;
    primaryHealthyNow = false;
    currentTime += 1_000;
    expect((await stickyClient.get<{ via: string }>("/warm2")).data.via).toBe("fb");

    workingFallbackReturnsHtml = true;
    primaryHealthyNow = true;
    expect((await stickyClient.get<{ via: string }>("/recover-get")).data.via).toBe("p");
    expect(stickyClient.getActiveEndpoint()).toBe("primary");

    // Ensure no unexpected probe failures on first client
    expect(calls.length).toBeGreaterThan(0);

    // 2. Stale fallback verification race: if primary recovers while Req A's verifyFallbackFingerprint
    //    is still in flight, Req A must NOT switch the healthy client back into sticky fallback.
    let releaseSlowVerify!: () => void;
    const slowVerifyGate = new Promise<void>((resolve) => {
      releaseSlowVerify = resolve;
    });
    let primaryRecovered = false;
    const { adapter: raceAdapter } = createMockHarness(async (req) => {
      if (req.baseURL === FALLBACK_BASE && req.url === "/health" && !req.headers["x-api-key"]) {
        await slowVerifyGate;
        return { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } };
      }
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE) {
        if (!primaryRecovered) {
          throw makeTransportError("ECONNREFUSED");
        }
        if (req.url === "/project.all" && !req.headers["x-api-key"]) {
          return {
            status: 401,
            headers: { "content-type": "application/json" },
            data: { message: "Unauthorized" },
          };
        }
        return { status: 200, headers: { "content-type": "application/json" }, data: { via: "p" } };
      }
      return { status: 200, headers: { "content-type": "application/json" }, data: { via: "fb" } };
    });

    const raceClient = createApiClient(makeConfig(), { adapter: raceAdapter });
    // Req A fails on primary -> pauses inside verifyFallbackFingerprint
    const reqA = raceClient.get<{ via: string }>("/req-a");
    await Promise.resolve();
    await Promise.resolve();

    // Primary recovers while Req A is still verifying fallback; Req B succeeds on primary
    primaryRecovered = true;
    expect((await raceClient.get<{ via: string }>("/req-b")).data.via).toBe("p");
    expect(raceClient.getActiveEndpoint()).toBe("primary");

    // Release Req A's stale verification -> Req A completes, but must NOT clobber active endpoint to fallback
    releaseSlowVerify();
    await reqA;
    expect(raceClient.getActiveEndpoint()).toBe("primary");
  });

  it("never leaks API keys, custom headers, baseURLs, error.message, or response.data into stderr logs", async () => {
    const secretBody = "secret-response-payload-xyz";
    const { adapter } = createMockHarness((req) => {
      if (req.url === "/fail-both") {
        throw makeTransportError("ECONNREFUSED");
      }
      if (req.url === "/fail-api") {
        return {
          status: 500,
          headers: { "content-type": "application/json" },
          data: { message: secretBody },
        };
      }
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE) {
        throw makeTransportError("ECONNREFUSED");
      }
      return { status: 200, headers: { "content-type": "application/json" }, data: { ok: true } };
    });

    const client = createApiClient(makeConfig(), { adapter });
    await client.get("/ok-via-fallback?secretQuery=should-not-log");
    await client.get("/fail-api").catch(() => {});

    const allLogs = capturedLogs().join("\n");
    expect(allLogs.length).toBeGreaterThan(0);
    expect(allLogs).not.toContain(API_KEY);
    expect(allLogs).not.toContain(CUSTOM_COOKIE);
    expect(allLogs).not.toContain("cf-id-secret");
    expect(allLogs).not.toContain("panel.example.com");
    expect(allLogs).not.toContain("127.0.0.1:13000");
    expect(allLogs).not.toContain(secretBody);
    expect(allLogs).not.toContain("should-not-log");
  });

  it("preserves real non-JSON 404 on verified fallback for GET and POST while catching hijacked 404", async () => {
    let fallbackHijacked = false;
    let primaryDown = true;

    const { calls, adapter } = createMockHarness((req) => {
      if (req.baseURL === PRIMARY_BASE) {
        if (primaryDown) {
          throw makeTransportError("ECONNREFUSED");
        }
        return {
          status: 200,
          headers: { "content-type": "application/json" },
          data: { via: "primary" },
        };
      }
      if (!fallbackHijacked) {
        const fbProbe = verifiedFallbackReply(req);
        if (fbProbe) return fbProbe;
      } else if (req.url === "/health" || req.url === "/project.all") {
        return {
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Foreign 404</html>",
        };
      }
      if (req.url === "/env.layout" || req.url === "/missing.post") {
        return {
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Next.js 404</html>",
        };
      }
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        data: { via: "fallback" },
      };
    });

    const client = createApiClient(makeConfig(), { adapter });
    // Enter sticky fallback
    expect((await client.get<{ via: string }>("/project.all")).data.via).toBe("fallback");
    expect(client.getActiveEndpoint()).toBe("fallback");

    // GET /env.layout returns 404 text/html on verified fallback -> keeps sticky, does NOT hit primary
    const primaryCountBeforeGet = calls.filter((c) => c.baseURL === PRIMARY_BASE).length;
    consoleErrorSpy.mockClear();
    let getErr: unknown;
    try {
      await client.get("/env.layout");
    } catch (error) {
      getErr = error;
    }
    expect((getErr as AxiosError).response?.status).toBe(404);
    expect(getApiFailureMeta(getErr)).toBeUndefined();
    expect(client.getActiveEndpoint()).toBe("fallback");
    expect(calls.filter((c) => c.baseURL === PRIMARY_BASE)).toHaveLength(primaryCountBeforeGet);
    expect(capturedLogs().filter((line) => line.includes("API request failed"))).toHaveLength(1);

    // POST /missing.post returns 404 text/html on verified fallback -> keeps sticky, does NOT hit primary
    const primaryCountBeforePost = calls.filter((c) => c.baseURL === PRIMARY_BASE).length;
    consoleErrorSpy.mockClear();
    let postErr: unknown;
    try {
      await client.post("/missing.post", { id: "1" });
    } catch (error) {
      postErr = error;
    }
    expect((postErr as AxiosError).response?.status).toBe(404);
    expect(getApiFailureMeta(postErr)).toBeUndefined();
    expect(client.getActiveEndpoint()).toBe("fallback");
    expect(calls.filter((c) => c.baseURL === PRIMARY_BASE)).toHaveLength(primaryCountBeforePost);
    expect(capturedLogs().filter((line) => line.includes("API request failed"))).toHaveLength(1);

    // Hijacked fallback mid-request: GET passes initial probe, returns 404 HTML, re-probe now fails -> drops sticky & tries primary
    let flipOnNextMissing = false;
    const { adapter: hijackAdapter } = createMockHarness((req) => {
      if (req.baseURL === PRIMARY_BASE) {
        if (primaryDown) {
          throw makeTransportError("ECONNREFUSED");
        }
        return {
          status: 200,
          headers: { "content-type": "application/json" },
          data: { via: "primary" },
        };
      }
      if (!fallbackHijacked) {
        const fbProbe = verifiedFallbackReply(req);
        if (fbProbe) return fbProbe;
      } else if (req.url === "/health" || req.url === "/project.all") {
        return {
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Foreign</html>",
        };
      }
      if (req.url === "/hijack-404") {
        if (flipOnNextMissing) {
          fallbackHijacked = true;
        }
        return {
          status: 404,
          headers: { "content-type": "text/html" },
          data: "<html>Foreign 404</html>",
        };
      }
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        data: { via: "fallback" },
      };
    });

    const hijackClient = createApiClient(makeConfig(), { adapter: hijackAdapter });
    expect((await hijackClient.get<{ via: string }>("/warm")).data.via).toBe("fallback");
    flipOnNextMissing = true;
    primaryDown = false;
    expect((await hijackClient.get<{ via: string }>("/hijack-404")).data.via).toBe("primary");
    expect(hijackClient.getActiveEndpoint()).toBe("primary");
  });

  it("does not re-probe fallback twice in one request when sticky verification fails and primary is down", async () => {
    let fallbackForeign = false;
    const { calls, adapter } = createMockHarness((req) => {
      if (req.baseURL === PRIMARY_BASE) {
        throw makeTransportError("ECONNREFUSED");
      }
      if (fallbackForeign) {
        return {
          status: 200,
          headers: { "content-type": "application/json" },
          data: { status: "ok" },
        };
      }
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        data: { via: "fallback" },
      };
    });

    const client = createApiClient(makeConfig(), { adapter });
    expect((await client.get<{ via: string }>("/warm")).data.via).toBe("fallback");
    expect(client.getActiveEndpoint()).toBe("fallback");

    // Fallback turns foreign while sticky is active, and primary is still down
    fallbackForeign = true;
    const callsBefore = calls.length;
    consoleErrorSpy.mockClear();

    let caught: unknown;
    try {
      await client.get("/during-sticky");
    } catch (error) {
      caught = error;
    }

    expect(getApiFailureMeta(caught)?.category).toBe("fallback-unverified");
    const newFallbackCalls = calls.slice(callsBefore).filter((c) => c.baseURL === FALLBACK_BASE);
    expect(newFallbackCalls).toHaveLength(2); // Exactly 1 probe pair (/health + /project.all), never 4!
    expect(
      capturedLogs().filter((line) => line.includes("Fallback fingerprint verification failed")),
    ).toHaveLength(1);
    expect(capturedLogs().filter((line) => line.includes("API request failed"))).toHaveLength(1);
  });

  it("logs API request failed strictly once on unexpected non-JSON 2xx in no-fallback and fallback paths", async () => {
    // 1. No-fallback fast path receiving 200 text/html
    const { adapter: noFbAdapter } = createMockHarness(() => ({
      status: 200,
      headers: { "content-type": "text/html" },
      data: "<html>Login</html>",
    }));
    const noFbClient = createApiClient(makeConfig({ fallbackUrl: undefined }), {
      adapter: noFbAdapter,
    });
    consoleErrorSpy.mockClear();
    let noFbErr: unknown;
    try {
      await noFbClient.get("/html-200");
    } catch (error) {
      noFbErr = error;
    }
    expect(getApiFailureMeta(noFbErr)?.category).toBe("edge-blocked");
    expect(capturedLogs().filter((line) => line.includes("API request failed"))).toHaveLength(1);

    // 2. Fallback receiving 200 text/html on POST
    let returnHtmlOnFallback = false;
    const { adapter: fbAdapter } = createMockHarness((req) => {
      const fbProbe = verifiedFallbackReply(req);
      if (fbProbe) return fbProbe;
      if (req.baseURL === PRIMARY_BASE) {
        throw makeTransportError("ECONNREFUSED");
      }
      if (returnHtmlOnFallback) {
        return {
          status: 200,
          headers: { "content-type": "text/html" },
          data: "<html>Hijack</html>",
        };
      }
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        data: { ok: true },
      };
    });
    const fbClient = createApiClient(makeConfig(), { adapter: fbAdapter });
    await fbClient.get("/warm");

    returnHtmlOnFallback = true;
    consoleErrorSpy.mockClear();
    let postHtmlErr: unknown;
    try {
      await fbClient.post("/mutate", { x: 1 });
    } catch (error) {
      postHtmlErr = error;
    }
    expect(getApiFailureMeta(postHtmlErr)?.category).toBe("fallback-unverified");
    expect(capturedLogs().filter((line) => line.includes("API request failed"))).toHaveLength(1);
  });

  it("classifies probeGet AbortSignal.timeout cancellations as timeout instead of unknown", async () => {
    let firstPost = true;
    const { adapter } = createMockHarness(async (req, rawConfig) => {
      if (req.baseURL === FALLBACK_BASE) {
        throw makeTransportError("ECONNREFUSED");
      }
      if (firstPost) {
        firstPost = false;
        throw makeTransportError("ECONNRESET");
      }
      // Simulate Axios 1.21.1 CanceledError (no cause) when probeGet's AbortSignal.timeout fires
      await new Promise<never>((_resolve, reject) => {
        const signal = rawConfig.signal as AbortSignal | undefined;
        const onAbort = () => {
          reject(new AxiosError("canceled", AxiosError.ERR_CANCELED, rawConfig));
        };
        if (signal?.aborted) {
          onAbort();
          return;
        }
        signal?.addEventListener("abort", onAbort, { once: true });
      });
      return { status: 200, headers: { "content-type": "application/json" }, data: {} };
    });

    const client = createApiClient(makeConfig(), {
      adapter,
      probeTimeoutMs: 30,
    });
    // Mark primarySuspect=true via POST ECONNRESET
    await client.post("/step1", {}).catch(() => {});

    // Next request runs probePrimary -> hits AbortSignal.timeout -> fallback unreachable -> throws timeout
    let caught: unknown;
    try {
      await client.get("/step2");
    } catch (error) {
      caught = error;
    }
    expect(getApiFailureMeta(caught)).toEqual({
      category: "timeout",
      endpoint: "primary",
      code: "TimeoutError",
    });
  });
});
