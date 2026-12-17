import { describe, expect, it } from "vitest";
import { normalizedSiteAddress, publicSiteOrigin, publishedSiteLink } from "./site-addresses.ts";
import { currentUploadUrl } from "./public-url-sanitizers.ts";

describe("Site address settings", () => {
  it("normalizes published addresses, including the API prefix", () => {
    expect(normalizedSiteAddress(" https://WWW.Example.test:443/ ", "siteUrl")).toBe(
      "https://www.example.test"
    );
    expect(normalizedSiteAddress("https://admin.example.test:8443", "adminUrl")).toBe(
      "https://admin.example.test:8443"
    );
    expect(normalizedSiteAddress("https://example.test/api/v1/", "apiUrl")).toBe(
      "https://example.test/api/v1"
    );
    expect(normalizedSiteAddress("https://example.test/", "apiUrl")).toBeNull();
    expect(normalizedSiteAddress("https://example.test/other", "adminUrl")).toBeNull();
  });

  it.each([
    "http://public.example",
    "https://localhost",
    "https:///example.test",
    "https://localhost.",
    "https://127.1",
    "https://[::1]",
    "https://[::ffff:127.0.0.1]",
    "https://0.0.0.0",
    "https://staff:secret@site.example",
    "https://site.example?tracking=1",
    "https://site.example#part",
    "//site.example",
    "javascript:alert(1)"
  ])("rejects %s in deployed environments", (value) => {
    for (const env of ["staging", "production"])
      expect(normalizedSiteAddress(value, "siteUrl", env)).toBeNull();
  });

  it("uses local development settings only when appropriate", () => {
    const local = "http://localhost:3100";
    const published = "https://www.example.test";
    expect(publicSiteOrigin(local, undefined, "development")).toBe(local);
    expect(publicSiteOrigin(local, published)).toBe(published);
    expect(publicSiteOrigin(null, published)).toBe(published);
    expect(publicSiteOrigin(local, undefined, "staging")).toBeNull();
    expect(publicSiteOrigin("https://new.example.test", published, "production")).toBe(
      "https://new.example.test"
    );
  });

  it("maps canonical links from either editor to the selected site without changing third-party links", () => {
    const origin = "https://published.example";
    expect(publishedSiteLink("http://localhost:3000/en/about", origin)).toBe(origin + "/en/about");
    expect(publishedSiteLink("/en/about", origin)).toBe(origin + "/en/about");
    expect(publishedSiteLink("https://other.example/en/about", origin)).toBe(
      "https://other.example/en/about"
    );
    expect(publishedSiteLink("//other.example", origin)).toBeUndefined();
  });

  it("converts legacy upload links without rewriting CDN resources or unrelated paths", () => {
    expect(currentUploadUrl("http://127.0.0.1:4000/uploads/logo.svg?v=2")).toBe(
      "/uploads/logo.svg?v=2"
    );
    for (const value of [
      "https://media.example/uploads/logo.png",
      "/uploads/logo.png",
      "http://localhost:4000/api/v1/status"
    ])
      expect(currentUploadUrl(value)).toBe(value);
  });
});
