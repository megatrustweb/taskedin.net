import { renderToStaticMarkup } from "react-dom/server";
import { defaultPublicTheme } from "@taskedin/shared-types-validation";
import { it, expect, vi } from "vitest";
import AppDownloadPage from "./page";
const { bootstrap } = vi.hoisted(() => ({ bootstrap: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../../lib/api-client", () => ({ getPublicBootstrap: bootstrap }));

it("falls back to Arabic without a language preference and only links visible destinations", async () => {
  bootstrap.mockResolvedValue({
    defaultLanguage: "en",
    media: [],
    theme: defaultPublicTheme,
    externalLinks: [
      { key: "app_store", url: "https://store.example/ios" },
      { key: "google_play", url: "https://store.example/android", visibleInEn: false }
    ]
  });
  const html = renderToStaticMarkup(await AppDownloadPage({}));
  expect(html).toContain('lang="ar"');
  expect(html).toContain("https://store.example/ios");
  expect(html).toContain("https://store.example/android");
  const alt = renderToStaticMarkup(
    await AppDownloadPage({ searchParams: Promise.resolve({ lang: "en" }) })
  );
  expect(alt).toContain('lang="en"');
  expect(alt).not.toContain("https://store.example");
});
