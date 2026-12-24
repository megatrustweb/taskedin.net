import { expect, type Page } from "@playwright/test";
import { asObject, configText } from "../../../apps/public-website/src/lib/i18n";
import {
  buildPublicMediaMap,
  selectPublicMedia
} from "../../../apps/public-website/src/lib/public-media";
import type { PublicFeatureEnvelope } from "../../../apps/public-website/src/lib/types";
import { publishedPage } from "./published-page";

import {
  defaultPublicHomeLanguage,
  expectBreakpointNavigation,
  expectNoHorizontalOverflow,
  expectNoUnsafePublicCtas,
  type PublicHomeLanguage
} from "./public-home";

export const publicFeatureDetailWidths = [390, 720, 1024, 1440, 1728] as const;
export const publicFeatureDetailLanguages = [
  "en",
  "ar"
] as const satisfies readonly PublicHomeLanguage[];
const featureCatalogue = {
  "project-task-management": ["إدارة-المهام-والمشاريع", "v1"],
  "task-checklists-recurring-tasks": ["قوائم-التحقق-والمهام-المتكررة", "v2"],
  "goals-responsibilities": ["الأهداف-والمسؤوليات", "v2"],
  "meetings-decisions": ["الاجتماعات-والقرارات", "v1"],
  "comments-files-updates": ["التعليقات-والملفات-والتحديثات", "v2"],
  "custom-workspaces": ["مساحات-عمل-مخصصة", "v2"],
  "workload-view": ["تخطيط-عبء-العمل", "v1"],
  "time-tracking": ["تتبع-الوقت", "v2"],
  "detailed-reports": ["لوحات-المعلومات-والتقارير", "v1"],
  "team-performance-tracking": ["متابعة-أداء-الفريق", "v1"],
  "roles-permissions": ["الأدوار-والصلاحيات", "v2"],
  "arabic-first-bilingual-support": ["دعم-العربية-والإنجليزية", "v1"]
} as const;
type FeatureSlug = keyof typeof featureCatalogue;
export const publicFeatureDetailSlugs = Object.keys(featureCatalogue) as FeatureSlug[];
export const featureExamples = [
  "project-task-management",
  "task-checklists-recurring-tasks"
] as const;

export const publicFeatureDetailSectionOrder = [
  ["feature_detail_hero", "featureDetailHero"],
  ["problem_solved", "featureDetailProblem"],
  ["how_it_works", "featureDetailProcess"],
  ["benefits", "featureDetailBenefits"],
  ["media_gallery", "featureDetailMedia"],
  ["feature_listing", "featureDetailRelated"],
  ["cta_banner", "featureDetailCta"]
] as const;

export function featureDetailPath(
  language: PublicHomeLanguage,
  slug: FeatureSlug,
  localized = false
) {
  const prefix = language === defaultPublicHomeLanguage ? "" : `/${language}`;
  if (localized && language === "ar") return `${prefix}/المميزات/${featureCatalogue[slug][0]}`;
  return `${prefix}/features/${slug}`;
}

// A clean database seed has English slugs and seven product blocks throughout.
// Resolve the catalogue independently of the rendered blocks so a missing guide fails.
let publishedPaths: Set<string> | undefined;
export async function hasLocalizedFeatureRoutes(page: Page) {
  if (!publishedPaths) {
    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)];
    publishedPaths = new Set(locations.map(([, url]) => decodeURI(new URL(url).pathname)));
  }
  return publishedPaths.has(featureDetailPath("ar", featureExamples[0], true));
}

async function featureRoute(page: Page, language: PublicHomeLanguage, slug: FeatureSlug) {
  const localized = await hasLocalizedFeatureRoutes(page);
  const path = featureDetailPath(language, slug, localized);
  expect(publishedPaths?.has(path), `Missing published route ${path}`).toBe(true);
  return { path, guide: localized && featureCatalogue[slug][1] === "v2" };
}

export function featureDetailDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function openPublicFeatureDetail(
  page: Page,
  language: PublicHomeLanguage,
  slug: FeatureSlug,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const { path, guide } = await featureRoute(page, language, slug);
  const response = await page.goto(path, {
    waitUntil: "domcontentloaded"
  });
  expect(response?.ok(), `${language}/${slug} returned ${response?.status()}`).toBe(true);
  expect(decodeURI(new URL(page.url()).pathname)).toBe(path);
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", featureDetailDirection(language));
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute(
    "dir",
    featureDetailDirection(language)
  );
  await page.evaluate(async () => document.fonts.ready);
  const popupClose = page.locator(".promotional-popup__close");
  if ((await popupClose.count()) > 0 && (await popupClose.isVisible())) {
    await popupClose.click();
  }
  return guide;
}

export async function expectPublicFeatureDetailSectionOrder(page: Page, guide: boolean) {
  const actual = await page.locator("main section.section-shell").evaluateAll((sections) =>
    sections.map((section) => {
      if (section.classList.contains("feature-guide")) return ["feature_guide", "default"];
      const widget = section.querySelector<HTMLElement>(".feature-detail-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  if (guide) {
    const [hero, , , , , related, action] = publicFeatureDetailSectionOrder;
    expect(actual).toEqual([hero, ["feature_guide", "default"], related, action]);
  } else {
    expect(actual).toEqual(publicFeatureDetailSectionOrder);
  }
}

// The feature hero image is optional. Compare the DOM to the two published
// sources independently of whether the renderer created a media container.
async function publishedHeroImageCount(page: Page) {
  const [published, directory] = await Promise.all([
    publishedPage(page),
    page.request.get(new URL("/api/v1/public/features", page.url()).href)
  ]);
  expect(directory.ok()).toBe(true);
  expect(published.page.purpose).toBe("FEATURE_DETAIL");
  const hero = published.page.widgets?.find(
    (widget) =>
      widget.widgetDefinition?.key === "feature_detail_hero" &&
      (!widget.status || widget.status === "ACTIVE")
  );
  if (!hero) throw new Error("Missing published Feature Detail hero");
  const config = asObject(hero.config);
  if (config.featureDetailLayout === "v3") return 0;
  const { items, media }: PublicFeatureEnvelope = await directory.json();
  const feature = items.find((item) => item.pageId === published.page.id);
  if (!feature) throw new Error("Missing published feature metadata");
  const mediaById = buildPublicMediaMap([...published.media, ...media]);
  const sources = [configText(asObject(config.featureDetail), "mediaId"), feature.imageMediaId];
  return Number(
    sources.some(
      (mediaId) =>
        selectPublicMedia(mediaById, {
          mediaId,
          language: published.language,
          usage: "meaningful",
          required: false
        })?.status === "ready"
    )
  );
}

export async function expectPublicFeatureDetailCounts(page: Page, guide: boolean) {
  await expect(page.locator("main h1")).toHaveCount(1);
  const heroImages = await publishedHeroImageCount(page);
  const hero = page.locator("main .feature-detail-hero__visual img");
  await expect(page.locator("main .feature-detail-hero__media")).toHaveCount(heroImages);
  await expect(hero).toHaveCount(heroImages);
  if (heroImages) await expect(hero).toHaveAttribute("alt", /\S/);
  const labels = await page
    .locator("main img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("alt")));
  expect(labels.join(" ")).not.toMatch(
    /\b(?:TBD|CMS|local development placeholder)\b|عنصر نائب للتطوير المحلي/iu
  );
  await expect(page.locator("main")).not.toContainText(
    /\b(?:TBD|CMS|Lorem ipsum)\b|أضف المحتوى|محرر القسم|إدارة محتوى الموقع/iu
  );
  await expect(page.locator(".feature-detail-related-card")).toHaveCount(4);
  await expect(page.locator(".feature-detail-trust-list li")).toHaveCount(6);
  if (guide) {
    const body = page.locator(".feature-guide .article-reading__body");
    await expect(body.locator("h2").first()).toBeVisible();
    await expect(body.locator(".article-prose li").first()).toBeVisible();
    await expect(body.locator("figure img[alt]:not([alt=''])").first()).toBeVisible();
    const targets = await body
      .locator("h2[id], h3[id]")
      .evaluateAll((heads) => heads.map((head) => "#" + head.id));
    expect(targets.length).toBeGreaterThan(1);
    expect(
      await page
        .locator(".feature-guide .article-toc a")
        .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")))
    ).toEqual(targets);
    return heroImages;
  }
  await expect(page.locator(".feature-detail-problem-card")).toHaveCount(5);
  await expect(page.locator(".feature-detail-process-step")).toHaveCount(5);
  await expect(page.locator(".feature-detail-benefit-card")).toHaveCount(6);
  await expect(page.locator(".feature-detail-team-card")).toHaveCount(6);
  await expect(page.locator(".feature-detail-media-card")).toHaveCount(3);
  return heroImages;
}

export async function expectPublicFeatureDetailHeroLayout(
  page: Page,
  width: number,
  heroImages: number
) {
  const columns = await page
    .locator(".feature-detail-hero__layout")
    .evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean)
    );
  expect(columns).toHaveLength(width < 840 || !heroImages ? 1 : 2);

  if (width < 600) {
    const copy = await page.locator(".feature-detail-hero__copy").boundingBox();
    expect(copy?.width ?? 0).toBeGreaterThanOrEqual(300);
  }
}

export async function expectPublicFeatureDetailActionsSafe(
  page: Page,
  language: PublicHomeLanguage
) {
  const prefix = language === defaultPublicHomeLanguage ? "" : `/${language}`;
  const pricing = `main a[href="${prefix}/pricing"]`;
  await expect(
    page.locator(language === "ar" ? `${pricing}, main a[href="${prefix}/الأسعار"]` : pricing)
  ).toHaveCount(1);
  const contact = `main a[href="${prefix}/contact-us"]`;
  await expect(
    page.locator(language === "ar" ? `${contact}, main a[href="${prefix}/تواصل-معنا"]` : contact)
  ).toHaveCount(1);
  await expect(page.locator(".feature-detail-related-card a")).toHaveCount(4);
  for (const action of await page.locator("main .home-widget__actions .cms-link").all()) {
    const box = await action.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(50.5);
  }
  await expectNoUnsafePublicCtas(page);
}

export { expectBreakpointNavigation, expectNoHorizontalOverflow };
