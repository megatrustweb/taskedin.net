import { defaultPublicTheme } from "@taskedin/shared-types-validation";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  source: vi.fn()
}));

vi.mock("../../../../lib/api-client", async () => {
  class PublicApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly statusText: string
    ) {
      super(message);
    }
  }
  return {
    getPublicBootstrap: mocks.bootstrap,
    getPublicCustomCodeSource: mocks.source,
    PublicApiError
  };
});

import { PublicApiError } from "../../../../lib/api-client";
import { GET } from "./route";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const instance = "22222222-2222-4222-8222-222222222222";

function source(language: "ar" | "en", overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    pageWidgetId,
    language,
    html: `<section id="authored">${language} source</section>`,
    css: "#authored { color: var(--color-primary); }",
    javascript: "document.body.dataset.authorRan = 'yes';",
    javascriptEnabled: true,
    frameTitle: language === "ar" ? "محتوى مخصص" : "Custom content",
    frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 },
    ...overrides
  };
}

function request(language: string, instanceToken = instance) {
  return new Request(
    `https://taskedin.example/__sandbox/custom-code/${pageWidgetId}?language=${language}&instance=${instanceToken}`
  );
}

function context(id = pageWidgetId) {
  return { params: Promise.resolve({ pageWidgetId: id }) };
}

describe("custom-code sandbox Route Handler", () => {
  beforeEach(() => {
    mocks.bootstrap.mockReset().mockResolvedValue({ theme: defaultPublicTheme });
    mocks.source.mockReset();
  });

  it.each(["ar", "en"] as const)(
    "renders validated %s source with locale and instance bridge",
    async (language) => {
      mocks.source.mockResolvedValue(source(language));

      const response = await GET(request(language), context());
      const body = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get("content-security-policy")).toMatch(/script-src 'nonce-[^']+'/);
      expect(body).toContain(
        `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`
      );
      expect(body).toContain(`${language} source`);
      expect(body).toContain(instance);
      expect(body).toContain("document.body.dataset.authorRan");
      expect(body).not.toContain("diagnosticCount");
      expect(mocks.source).toHaveBeenCalledWith(pageWidgetId, language);
    }
  );

  it("omits the author script when JavaScript is disabled", async () => {
    mocks.source.mockResolvedValue(
      source("en", {
        javascript: "globalThis.DISABLED_AUTHOR_MARKER = true;",
        javascriptEnabled: false
      })
    );

    const response = await GET(request("en"), context());
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).not.toContain("DISABLED_AUTHOR_MARKER");
    expect(body).toContain('post("ready")');
  });

  it.each([
    ["not-a-uuid", "en", instance],
    [pageWidgetId, "fr", instance],
    [pageWidgetId, "en", "not-a-uuid"]
  ])("rejects invalid path/query input before fetching source", async (id, language, token) => {
    const response = await GET(request(language, token), context(id));

    expect(response.status).toBe(404);
    expect(mocks.source).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("not-a-uuid");
  });

  it("rejects duplicate or unknown query fields before fetching source", async () => {
    const response = await GET(
      new Request(
        `https://taskedin.example/__sandbox/custom-code/${pageWidgetId}?language=en&language=ar&instance=${instance}&source=https://attacker.example`
      ),
      context()
    );

    expect(response.status).toBe(404);
    expect(mocks.source).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("attacker.example");
  });

  it("fails closed when a source that bypassed the backend is policy-invalid", async () => {
    mocks.source.mockResolvedValue(
      source("en", { html: "<script>globalThis.UNSAFE_MARKER = true</script>" })
    );

    const response = await GET(request("en"), context());
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).not.toContain("UNSAFE_MARKER");
  });

  it("maps backend not-found to 404 and every other source/theme failure to inert 503", async () => {
    mocks.source.mockRejectedValueOnce(new PublicApiError("missing detail", 404, "Not Found"));
    const missing = await GET(request("en"), context());
    mocks.source.mockRejectedValueOnce(new PublicApiError("backend detail", 503, "Unavailable"));
    const unavailable = await GET(request("en"), context());
    mocks.source.mockResolvedValueOnce(source("en"));
    mocks.bootstrap.mockRejectedValueOnce(new Error("theme stack detail"));
    const themeFailure = await GET(request("en"), context());

    expect(missing.status).toBe(404);
    expect(unavailable.status).toBe(503);
    expect(themeFailure.status).toBe(503);
    for (const response of [missing, unavailable, themeFailure]) {
      const body = await response.text();
      expect(body).not.toContain("detail");
      expect(body).not.toContain("source");
      expect(response.headers.get("cache-control")).toBe("no-store, private");
    }
  });

  it("uses a fresh nonce per response and never accepts bridge identity from author input", async () => {
    const attackerToken = "33333333-3333-4333-8333-333333333333";
    mocks.source.mockResolvedValue(source("en", { instanceToken: attackerToken }));

    const first = await GET(request("en"), context());
    const second = await GET(request("en"), context());
    const firstBody = await first.text();
    const firstCsp = first.headers.get("content-security-policy") ?? "";
    const secondCsp = second.headers.get("content-security-policy") ?? "";
    const firstNonce = /script-src 'nonce-([^']+)'/.exec(firstCsp)?.[1];

    expect(firstCsp).not.toBe(secondCsp);
    expect(firstNonce).toBeTruthy();
    expect(firstBody).toContain(`nonce="${firstNonce}"`);
    expect(firstBody).toContain(instance);
    expect(firstBody).not.toContain(attackerToken);
  });
});
