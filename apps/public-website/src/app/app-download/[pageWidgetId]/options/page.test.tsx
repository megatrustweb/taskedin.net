import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ options: vi.fn(), notFound: vi.fn() }));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-taskedin-language": "en" })
}));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound
}));

vi.mock("../../../../lib/api-client", () => ({
  getPublicBootstrap: async () => ({ defaultLanguage: "en", media: [] }),
  getPublicAppDownloadOptions: mocks.options,
  isPublicApiNotFound: (error: unknown) =>
    Boolean(error && typeof error === "object" && "status" in error && error.status === 404)
}));

import AppDownloadOptionsPage, { dynamic, metadata } from "./page";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const iosUrl = "https://apps.apple.com/eg/app/taskedin/id1593347270";
const androidUrl = "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro";
const pageProps = { params: Promise.resolve({ pageWidgetId }) };

describe("app download options page", () => {
  beforeEach(() => {
    mocks.options.mockReset();
    mocks.notFound.mockReset();
    mocks.notFound.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
  });

  it("is force-dynamic and excluded from indexing", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it("makes one non-counting options request and renders the chooser", async () => {
    mocks.options.mockResolvedValue({ iosUrl, androidUrl });

    const markup = renderToStaticMarkup(await AppDownloadOptionsPage(pageProps));

    expect(mocks.options).toHaveBeenCalledTimes(1);
    expect(mocks.options).toHaveBeenCalledWith(pageWidgetId);
    expect(markup).toContain(iosUrl.replaceAll("&", "&amp;"));
    expect(markup).toContain(androidUrl.replaceAll("&", "&amp;"));
  });

  it("delegates backend 404 responses to the nested not-found boundary", async () => {
    mocks.options.mockRejectedValue({ status: 404 });

    await expect(AppDownloadOptionsPage(pageProps)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledTimes(1);
  });

  it("renders a branded unavailable state for backend failures", async () => {
    mocks.options.mockRejectedValue(new Error("backend unavailable"));

    const markup = renderToStaticMarkup(await AppDownloadOptionsPage(pageProps));

    expect(markup).toContain("Download temporarily unavailable");
    expect(markup).not.toContain("/brand/taskedin-favicon.png");
    expect(markup).not.toContain("store-badges");
  });
});
