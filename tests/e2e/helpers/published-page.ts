import { expect, type Page } from "@playwright/test";
import { asArray, asObject, configText } from "../../../apps/public-website/src/lib/i18n";
import type { PublicPageResponse } from "../../../apps/public-website/src/lib/types";
import type { PublicHomeLanguage } from "./public-home";

export async function publishedPage(page: Page): Promise<PublicPageResponse> {
  const route = new URL(page.url());
  const url = new URL("/api/v1/public/page-by-path", route);
  url.searchParams.set("path", decodeURIComponent(route.pathname));
  const response = await page.request.get(url.href);
  expect(response.ok()).toBe(true);
  return response.json();
}

export async function publishedIndexPath(page: Page, language: PublicHomeLanguage, slug: string) {
  const response = await page.request.get("/api/v1/public/page-by-path", { params: { path: "/" } });
  expect(response.ok()).toBe(true);
  return publishedRoutes(await response.json(), language).path(slug);
}

export async function publishedHome(page: Page, language: PublicHomeLanguage) {
  const home = await publishedPage(page);
  expect(home.language).toBe(language);
  expect(home.defaultLanguage).toBe(process.env.DEFAULT_LANGUAGE === "en" ? "en" : "ar");
  return publishedRoutes(home, language);
}

function publishedRoutes(home: PublicPageResponse, language: PublicHomeLanguage) {
  const { routeCatalogue, defaultLanguage } = home;
  function path(slug: string) {
    const entry = routeCatalogue.find((item) => item.parentId === null && item.slugEn === slug);
    if (!entry) throw new Error(`Missing published Home destination: ${slug}`);
    const prefix = language === defaultLanguage ? "" : `/${language}`;
    return `${prefix}/${language === "ar" ? entry.slugAr : entry.slugEn}`;
  }
  return { home, path };
}

export function publishedWheelCount({ page, language, routeCatalogue }: PublicPageResponse) {
  const wheel = page.widgets?.find(
    (widget) =>
      widget.widgetDefinition?.key === "cards_grid" &&
      asObject(asObject(widget.config).presentation).preset === "featuresWheelV2"
  );
  if (!wheel) throw new Error("Missing published Home feature wheel");
  const content = asObject(language === "ar" ? wheel.contentAr : wheel.contentEn);
  const groups = [content.cards_grid, content.cards, content.items];
  const cards = groups.map(asArray).find((group) => group.length) ?? [];
  const visible = cards.filter((card) => {
    const id = configText(asObject(card), "featurePageId");
    return !id || routeCatalogue.some((entry) => entry.id === id);
  });
  expect(visible.length).toBeGreaterThan(0);
  const terminal = asObject(content.terminalCard);
  const showTerminal = asObject(wheel.config).showTerminalCard !== false;
  return visible.length + Number(showTerminal && !!configText(terminal, "title", "wheelLabel"));
}
