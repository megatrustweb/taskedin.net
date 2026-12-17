import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("security.txt route", () => {
  it("returns 404 without an approved contact", async () => {
    vi.stubEnv("SECURITY_CONTACT", "");
    vi.stubEnv("PUBLIC_SITE_URL", "https://www.example.test");

    const response = GET();

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("publishes the validated policy as plain text", async () => {
    vi.stubEnv("SECURITY_CONTACT", "https://www.example.test/security");
    vi.stubEnv("PUBLIC_SITE_URL", "https://www.example.test");

    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/plain");
    expect(await response.text()).toContain("Contact: https://www.example.test/security");
  });
});
