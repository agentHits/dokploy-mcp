import { describe, expect, it } from "bun:test";
import { AxiosHeaders } from "axios";
import {
  API_FAILURE_META,
  type ApiFailureCategory,
  attachApiFailureMeta,
  canFailoverError,
  classifyFailure,
  getApiFailureMeta,
  getSafeFailureDetails,
  isJsonContentType,
  isNonJsonHttpResponse,
  isRedirectStatus,
  isRetryableTransportError,
  isUnexpectedNonJson2xx,
} from "./apiErrors.js";

describe("apiErrors classification", () => {
  it("classifies POSIX and Bun pre-connect codes as network + pre-connect", () => {
    const codes = [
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
    ];

    for (const code of codes) {
      const err = { isAxiosError: true, code, request: {} };
      const classified = classifyFailure(err);
      expect(classified.category).toBe("network");
      expect(classified.isPreConnect).toBe(true);
      expect(classified.safeCode).toBe(code);
      expect(canFailoverError(err, "GET")).toBe(true);
      expect(canFailoverError(err, "POST")).toBe(true);
      expect(isRetryableTransportError(err)).toBe(true);
    }
  });

  it("classifies all TLS codes and prefixes as tls-error + pre-connect", () => {
    const tlsCodes = [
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
      "ERR_TLS_CUSTOM_FAILURE",
      "ERR_SSL_WRONG_VERSION_NUMBER",
      "TLS_ALERT_BAD_CERT",
    ];

    for (const code of tlsCodes) {
      const err = { isAxiosError: true, code, request: {} };
      const classified = classifyFailure(err);
      expect(classified.category).toBe("tls-error");
      expect(classified.isPreConnect).toBe(true);
      expect(canFailoverError(err, "GET")).toBe(true);
      expect(canFailoverError(err, "POST")).toBe(true);
      expect(isRetryableTransportError(err)).toBe(true);
    }
  });

  it("treats post-delivery timeouts and connection resets as GET-only failover", () => {
    for (const err of [
      { isAxiosError: true, code: "ECONNABORTED", request: {} },
      { isAxiosError: true, code: "ETIMEDOUT", request: {} },
      {
        isAxiosError: true,
        code: "ERR_CANCELED",
        cause: new DOMException("timeout", "TimeoutError"),
      },
    ]) {
      const classified = classifyFailure(err);
      expect(classified.category).toBe("timeout");
      expect(classified.isPreConnect).toBe(false);
      expect(canFailoverError(err, "GET")).toBe(true);
      expect(canFailoverError(err, "POST")).toBe(false);
      expect(isRetryableTransportError(err)).toBe(true);
    }

    for (const code of ["ECONNRESET", "EPIPE", "ConnectionClosed"]) {
      const err = { isAxiosError: true, code, request: {} };
      const classified = classifyFailure(err);
      expect(classified.category).toBe("connection-reset");
      expect(classified.isPreConnect).toBe(false);
      expect(canFailoverError(err, "GET")).toBe(true);
      expect(canFailoverError(err, "POST")).toBe(false);
      expect(isRetryableTransportError(err)).toBe(true);
    }
  });

  it("handles nested cause chains, cycles, depth limits, and AggregateError correctly", () => {
    // Wrapper ERR_NETWORK with pre-connect leaf in cause
    const wrapped = {
      isAxiosError: true,
      code: "ERR_NETWORK",
      cause: new Error("outer", { cause: { code: "ECONNREFUSED" } }),
    };
    expect(classifyFailure(wrapped).isPreConnect).toBe(true);
    expect(classifyFailure(wrapped).safeCode).toBe("ECONNREFUSED");
    expect(canFailoverError(wrapped, "POST")).toBe(true);

    // Pure pre-connect AggregateError
    const pureAggregate = {
      isAxiosError: true,
      code: "ERR_NETWORK",
      cause: new AggregateError(
        [{ code: "ECONNREFUSED" }, { code: "ECONNREFUSED" }],
        "all refused",
      ),
    };
    expect(classifyFailure(pureAggregate).isPreConnect).toBe(true);
    expect(canFailoverError(pureAggregate, "POST")).toBe(true);

    // Mixed AggregateError (ECONNREFUSED + ECONNRESET) must NOT allow POST failover
    const mixedAggregate = {
      isAxiosError: true,
      code: "ECONNREFUSED",
      cause: new AggregateError([{ code: "ECONNREFUSED" }, { code: "ECONNRESET" }], "mixed"),
    };
    expect(classifyFailure(mixedAggregate).isPreConnect).toBe(false);
    expect(classifyFailure(mixedAggregate).category).toBe("connection-reset");
    expect(canFailoverError(mixedAggregate, "GET")).toBe(true);
    expect(canFailoverError(mixedAggregate, "POST")).toBe(false);

    // Empty AggregateError must NOT allow POST failover
    const emptyAggregate = {
      isAxiosError: true,
      code: "ECONNREFUSED",
      cause: new AggregateError([], "empty"),
    };
    expect(classifyFailure(emptyAggregate).isPreConnect).toBe(false);
    expect(canFailoverError(emptyAggregate, "GET")).toBe(true);
    expect(canFailoverError(emptyAggregate, "POST")).toBe(false);

    // AggregateError with one unclassified leaf must fail closed for POST
    const partialAggregate = {
      isAxiosError: true,
      code: "ERR_NETWORK",
      cause: new AggregateError([{ code: "ECONNREFUSED" }, new Error("opaque")], "partial"),
    };
    expect(classifyFailure(partialAggregate).isPreConnect).toBe(false);
    expect(canFailoverError(partialAggregate, "POST")).toBe(false);

    // Depth > 8 fails closed for POST
    let deep: Record<string, unknown> = { code: "ECONNREFUSED" };
    for (let i = 0; i < 10; i++) {
      deep = { cause: deep };
    }
    expect(classifyFailure(deep).isPreConnect).toBe(false);
    expect(canFailoverError(deep, "POST")).toBe(false);

    // Cyclic cause terminates cleanly
    const a: Record<string, unknown> = { code: "ECONNREFUSED" };
    const b: Record<string, unknown> = { cause: a };
    a.cause = b;
    expect(classifyFailure(a).isPreConnect).toBe(true);

    // Unsafe code string is never copied to safeCode
    const unsafeCode = { isAxiosError: true, code: "secret=value with spaces!" };
    expect(classifyFailure(unsafeCode).safeCode).toBeUndefined();
  });

  it("handles redirects, non-JSON detection, forcedJSONParsing, and mock compatibility", () => {
    for (const status of [301, 302, 303, 307, 308]) {
      expect(isRedirectStatus(status)).toBe(true);
      const err = {
        isAxiosError: true,
        code: "ERR_BAD_RESPONSE",
        response: { status, headers: { location: "/login" }, data: "" },
      };
      const classified = classifyFailure(err);
      expect(classified.category).toBe("edge-blocked");
      expect(classified.isRedirect).toBe(true);
      expect(canFailoverError(err, "GET")).toBe(true);
      expect(canFailoverError(err, "POST")).toBe(true);
      expect(isRetryableTransportError(err)).toBe(false);
    }

    expect(
      isJsonContentType(new AxiosHeaders({ "Content-Type": "application/json; charset=utf-8" })),
    ).toBe(true);
    expect(isJsonContentType({ "Content-Type": "application/problem+json" })).toBe(true);
    expect(isJsonContentType({ "content-type": ["application/json"] })).toBe(true);
    expect(isJsonContentType({ "content-type": "text/html; charset=utf-8" })).toBe(false);
    expect(isJsonContentType({})).toBe(false);

    // forcedJSONParsing turns text/plain "404" or "null" into number/null, still detected as non-JSON
    expect(
      isNonJsonHttpResponse({
        status: 404,
        headers: new AxiosHeaders({ "Content-Type": "text/plain" }),
        data: 404,
      }),
    ).toBe(true);
    expect(
      isNonJsonHttpResponse({
        status: 403,
        headers: { "Content-Type": "text/plain" },
        data: null,
      }),
    ).toBe(true);

    // Headerless mock with object body (server.test.ts style) stays JSON-compatible
    expect(isNonJsonHttpResponse({ status: 403, data: { message: "forbidden" } })).toBe(false);
    // Headerless response with non-empty string body is non-JSON
    expect(isNonJsonHttpResponse({ status: 403, data: "<html>WAF</html>" })).toBe(true);

    // 2xx validation
    expect(isUnexpectedNonJson2xx({ status: 204, headers: {}, data: "" })).toBe(false);
    expect(isUnexpectedNonJson2xx({ status: 200, headers: {}, data: "" })).toBe(false);
    expect(isUnexpectedNonJson2xx({ status: 200, headers: {}, data: null })).toBe(false);
    expect(
      isUnexpectedNonJson2xx({
        status: 200,
        headers: { "content-type": "application/json" },
        data: { ok: true },
      }),
    ).toBe(false);
    expect(
      isUnexpectedNonJson2xx({
        status: 200,
        headers: { "content-type": "text/html" },
        data: "<html>Login</html>",
      }),
    ).toBe(true);

    const html200Err = {
      isAxiosError: true,
      response: {
        status: 200,
        headers: { "content-type": "text/html" },
        data: "<html>Login</html>",
      },
    };
    expect(canFailoverError(html200Err, "GET")).toBe(true);
    expect(canFailoverError(html200Err, "POST")).toBe(false);
    expect(isRetryableTransportError(html200Err)).toBe(false);
  });

  it("handles confirmed vs unconfirmed 403/404, gateway 5xx, real JSON errors, and non-enumerable meta", () => {
    const unconfirmed404 = {
      isAxiosError: true,
      response: { status: 404, headers: { "content-type": "text/html" }, data: "<html>404</html>" },
    };
    expect(canFailoverError(unconfirmed404, "GET")).toBe(false);
    expect(canFailoverError(unconfirmed404, "POST")).toBe(false);

    const confirmed404 = {
      isAxiosError: true,
      response: { status: 404, headers: { "content-type": "text/html" }, data: "<html>404</html>" },
    };
    attachApiFailureMeta(confirmed404, { category: "edge-blocked", endpoint: "primary" });
    expect(Object.keys(confirmed404)).not.toContain(API_FAILURE_META as unknown as string);
    expect(Object.propertyIsEnumerable.call(confirmed404, API_FAILURE_META)).toBe(false);
    expect(getApiFailureMeta(confirmed404)).toEqual({
      category: "edge-blocked",
      endpoint: "primary",
    });
    expect(canFailoverError(confirmed404, "GET")).toBe(true);
    expect(canFailoverError(confirmed404, "POST")).toBe(true);
    expect(isRetryableTransportError(confirmed404)).toBe(false);

    for (const status of [502, 503, 504]) {
      const gwErr = { isAxiosError: true, response: { status } };
      expect(canFailoverError(gwErr, "GET")).toBe(true);
      expect(canFailoverError(gwErr, "POST")).toBe(false);
      expect(isRetryableTransportError(gwErr)).toBe(true);
    }

    for (const status of [400, 401, 403, 404, 409, 412, 422, 500]) {
      const apiErr = {
        isAxiosError: true,
        response: {
          status,
          headers: { "content-type": "application/json" },
          data: { message: "x" },
        },
      };
      expect(canFailoverError(apiErr, "GET")).toBe(false);
      expect(canFailoverError(apiErr, "POST")).toBe(false);
      expect(isRetryableTransportError(apiErr)).toBe(false);
    }

    const unverifiedErr = new Error("fallback mismatch");
    attachApiFailureMeta(unverifiedErr, { category: "fallback-unverified", endpoint: "fallback" });
    expect(canFailoverError(unverifiedErr, "GET")).toBe(false);
    expect(canFailoverError(unverifiedErr, "POST")).toBe(false);
    expect(isRetryableTransportError(unverifiedErr)).toBe(false);

    // Bare AxiosError without request/code/response must not retry (server.test.ts compatibility)
    expect(isRetryableTransportError({ isAxiosError: true })).toBe(false);

    // AbortSignal.timeout CanceledError without cause honored via attached timeout meta
    const abortedTimeout = { isAxiosError: true, code: "ERR_CANCELED", cause: undefined };
    attachApiFailureMeta(abortedTimeout, { category: "timeout", code: "TimeoutError" });
    const classifiedAbort = classifyFailure(abortedTimeout);
    expect(classifiedAbort.category).toBe("timeout");
    expect(classifiedAbort.isPreConnect).toBe(false);
    expect(classifiedAbort.safeCode).toBe("TimeoutError");
    expect(canFailoverError(abortedTimeout, "GET")).toBe(true);
    expect(canFailoverError(abortedTimeout, "POST")).toBe(false);
    expect(isRetryableTransportError(abortedTimeout)).toBe(true);
    expect(getSafeFailureDetails(abortedTimeout)).toContain("request timed out");
  });

  it("returns fixed static diagnostics for every category without leaking secrets", () => {
    const categories: ApiFailureCategory[] = [
      "network",
      "timeout",
      "connection-reset",
      "tls-error",
      "edge-blocked",
      "fallback-unverified",
      "unknown",
    ];

    for (const category of categories) {
      const err = new Error("sensitive-token=secret-value-123 https://private.example");
      attachApiFailureMeta(err, { category });
      const details = getSafeFailureDetails(err);
      expect(details).toBeDefined();
      expect(details).not.toContain("secret-value-123");
      expect(details).not.toContain("private.example");
    }
  });
});
