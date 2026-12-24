import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../../../proxy";
import { renderPrivatePage } from "./render-private-page";

const mocks = vi.hoisted(() => ({
  collections: vi.fn(async () => ({ media: [] })),
  bootstrap: vi.fn(async () => ({ media: [] })),
  render: vi.fn(async () => null)
}));
vi.mock("../../../lib/api-client", () => ({
  getPublicBootstrap: mocks.bootstrap,
  getPublicCollections: mocks.collections
}));
vi.mock("../../../components/live-public-page-renderer", () => ({
  LivePublicPageRenderer: mocks.render
}));
vi.mock("../../../components/public-shell", () => ({ PublicShell: () => null }));

const token = "d".repeat(43);
const page = {
  id: "page",
  titleAr: "عنوان",
  titleEn: "Draft",
  seoJson: { metaTitleAr: "عنوان البحث", metaDescriptionAr: "وصف البحث" },
  ogJson: { titleAr: "عنوان المشاركة" },
  widgets: []
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
describe("private preview public surface", () => {
  it("skips public route resolution and requests private no-store no-index responses", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const res = await proxy(new NextRequest("http://localhost:3000/admin-preview/private?lang=ar"));
    expect(fetch).not.toHaveBeenCalled();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("x-middleware-request-x-taskedin-language")).toBe("ar");
  });

  it("does not render invalid, expired or hidden snapshots", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ expiresAt: 1, page, media: [], language: "en" }))
      .mockResolvedValueOnce(
        Response.json({
          expiresAt: Date.now() + 10000,
          page: { ...page, widgets: [{ status: "DRAFT" }] },
          media: [],
          language: "en"
        })
      );
    vi.stubGlobal("fetch", fetch);
    await expect(renderPrivatePage("invalid", "en")).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    await expect(renderPrivatePage(token, "en")).resolves.toBeNull();
    await expect(renderPrivatePage(token, "en")).resolves.toBeNull();
    expect(mocks.bootstrap).not.toHaveBeenCalled();
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    "requests ranked cards only for published previews (published=%s)",
    async (published) => {
      const snapshot = {
        ...page,
        purpose: "BLOG_POST",
        publishedAt: published ? "2026-11-12T09:30:00Z" : null,
        widgets: [
          {
            status: "ACTIVE",
            widgetDefinition: { key: "blog_listing" },
            config: { presentation: { widgetKey: "blog_listing", preset: "blogsRelated" } }
          }
        ]
      };
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValueOnce(
          Response.json({
            expiresAt: Date.now() + 600000,
            page: snapshot,
            media: [],
            language: "en"
          })
        )
      );
      await renderPrivatePage(token, "en");
      expect(mocks.collections).toHaveBeenCalledWith(new Set(["blog"]), {
        blog: {
          language: "en",
          featuredLimit: 0,
          ...(published ? { pageId: page.id, relatedLimit: 3, pageSize: 1 } : { pageSize: 3 })
        }
      });
    }
  );

  it("redeems in a POST body, renders the public page and applies localized draft metadata", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ expiresAt: Date.now() + 600000, page, media: [], language: "en" })
      );
    vi.stubGlobal("fetch", fetch);
    const result = await renderPrivatePage(token, "ar", "nonce");
    expect(result).toMatchObject({
      title: "عنوان البحث",
      description: "وصف البحث",
      socialTitle: "عنوان المشاركة",
      language: "ar"
    });
    const [url, options] = fetch.mock.calls[0]!;
    expect(url).not.toContain(token);
    expect(options).toMatchObject({
      method: "POST",
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      body: JSON.stringify({ token })
    });
    expect(mocks.render).toHaveBeenCalledWith(
      expect.objectContaining({ page, language: "ar", privatePreview: { documentNonce: "nonce" } })
    );
    expect(result?.content.props.preview).toBe(true);
  });
});
