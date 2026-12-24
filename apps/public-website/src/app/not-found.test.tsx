import { beforeEach, describe, expect, it, vi } from "vitest";
import NotFound from "./not-found";
import { PublicNotFoundPage, StandaloneNotFound } from "./public-not-found-page";

const { lookup, request } = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock("next/headers", () => ({ headers: request }));
vi.mock("../lib/api-client", () => ({ getPublicPageByPath: lookup }));
vi.mock("./public-not-found-page", () => ({
  PublicNotFoundPage: vi.fn(),
  StandaloneNotFound: vi.fn()
}));

describe("root not-found boundary", () => {
  beforeEach(() => {
    lookup.mockReset();
    request.mockReset();
  });

  it.each([
    ["/en/pricing", "en"],
    ["/الأسعار", "ar"]
  ])("reuses the resolved page path for the compact fallback on %s", async (path, language) => {
    request.mockResolvedValue(new Headers({ "x-taskedin-original-path": encodeURI(path) }));
    lookup.mockResolvedValue({ page: { id: "page" }, language });
    const element = await NotFound();
    expect(lookup).toHaveBeenCalledWith(path);
    expect(element.type).toBe(StandaloneNotFound);
    expect(element.props.language).toBe(language);
  });

  it.each(["", "/admin-preview/private", "/system-not-found", "/uploads/example.webp"])(
    "does not probe a missing or reserved path (%s)",
    async (path) => {
      const headers = new Headers();
      if (path) headers.set("x-taskedin-original-path", path);
      request.mockResolvedValue(headers);
      expect((await NotFound()).type).toBe(PublicNotFoundPage);
      expect(lookup).not.toHaveBeenCalled();
    }
  );

  it("keeps the full CMS page on a proxy 404 without a second lookup", async () => {
    request.mockResolvedValue(
      new Headers({ "x-taskedin-original-path": "/missing", "x-taskedin-not-found-rewrite": "1" })
    );
    expect((await NotFound()).type).toBe(PublicNotFoundPage);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("keeps the full CMS fallback for a missing page or lookup failure", async () => {
    request.mockResolvedValue(new Headers({ "x-taskedin-original-path": "/missing" }));
    lookup.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("Unavailable"));
    expect((await NotFound()).type).toBe(PublicNotFoundPage);
    expect((await NotFound()).type).toBe(PublicNotFoundPage);
  });
});
