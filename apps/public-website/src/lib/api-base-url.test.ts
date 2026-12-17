import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiBaseUrl, getPublicApiBaseUrl } from "./api-base-url";

describe("getApiBaseUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses the internal address for server rendering", () => {
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1/");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");

    expect(getApiBaseUrl()).toBe("http://api:4000/api/v1");
  });

  it("never selects the internal address in a browser", () => {
    vi.stubGlobal("window", {});
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1/");

    expect(getApiBaseUrl()).toBe("/api/v1");
  });

  it("requires an absolute server API address", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");

    expect(() => getApiBaseUrl()).toThrow(/API_INTERNAL_BASE_URL/);
  });

  it("supports a legacy absolute public URL during server rendering", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test/api/v1///");

    expect(getApiBaseUrl()).toBe("https://api.example.test/api/v1");
  });

  it("uses the local API fallback when both variables are absent", () => {
    expect(getApiBaseUrl()).toBe("http://localhost:4000/api/v1");
  });

  it.each([
    ["protocol-relative", "//api.example.test/api/v1"],
    ["non-HTTP protocol", "ftp://api.example.test/api/v1"],
    ["embedded username", "https://staff@api.example.test/api/v1"],
    ["embedded password", "https://staff:secret@api.example.test/api/v1"],
    ["query", "https://api.example.test/api/v1?token=value"],
    ["fragment", "https://api.example.test/api/v1#private"]
  ])("rejects a %s absolute API address", (_label, value) => {
    vi.stubEnv("API_INTERNAL_BASE_URL", value);

    expect(() => getApiBaseUrl()).toThrow(/API_INTERNAL_BASE_URL/);
  });

  it("rejects browser-relative paths that are not root-relative", () => {
    vi.stubGlobal("window", {});
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "api/v1");

    expect(() => getApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
});

describe("getPublicApiBaseUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("keeps browser calls on the current domain with unset or legacy local configuration", () => {
    for (const address of [
      undefined,
      "http://localhost:4000/api/v1",
      "http://127.0.0.1:4000/api/v1"
    ]) {
      vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", address);
      expect(getPublicApiBaseUrl()).toBe("/api/v1");
    }
  });
  it("never exposes the internal API address during server rendering", () => {
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1/");

    expect(getPublicApiBaseUrl()).toBe("/api/v1");
  });

  it("uses the same public address in browser execution", () => {
    vi.stubGlobal("window", {});
    vi.stubEnv("API_INTERNAL_BASE_URL", "http://api:4000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://public-api.example.test/api/v1/");

    expect(getPublicApiBaseUrl()).toBe("https://public-api.example.test/api/v1");
  });

  it.each([
    ["protocol-relative", "//api.example.test/api/v1"],
    ["non-HTTP protocol", "ftp://api.example.test/api/v1"],
    ["credentials", "https://staff:secret@api.example.test/api/v1"],
    ["query", "https://api.example.test/api/v1?token=value"],
    ["fragment", "https://api.example.test/api/v1#private"],
    ["relative query", "/api/v1?token=value"],
    ["unsafe relative path", "/api/../v1"]
  ])("rejects a %s public API address", (_label, value) => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", value);

    expect(() => getPublicApiBaseUrl()).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
});
