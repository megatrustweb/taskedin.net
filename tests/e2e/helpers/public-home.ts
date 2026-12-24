import { expect, type Page } from "@playwright/test";
import { publishedHome } from "./published-page";

export const publicHomeWidths = [390, 768, 1024, 1440, 1728] as const;

export const publicHomeLanguages = ["en", "ar"] as const;

export type PublicHomeLanguage = (typeof publicHomeLanguages)[number];

export const defaultPublicHomeLanguage: PublicHomeLanguage =
  process.env.DEFAULT_LANGUAGE === "en" ? "en" : "ar";

export const publicHomeSectionOrder = [
  ["hero", "homeHeroV2"],
  ["cards_grid", "showcaseSlider"],
  ["cards_grid", "featuresWheelV2"],
  ["logo_grid", "integrationsOrbit"],
  ["benefits", "mediaSplit"],
  ["benefits", "editorialFeature"],
  ["feature_listing", "capabilityColumns"],
  ["feature_listing", "useCasesSlider"],
  ["pricing_teaser", "default"],
  ["cards_grid", "solutionTabs"],
  ["app_store_links", "mobileShowcase"],
  ["logo_grid", "default"],
  ["cards_grid", "testimonialCarousel"],
  ["blog_listing", "default"],
  ["company_profile_download", "default"],
  ["faq_accordion", "default"],
  ["app_store_links", "storeDownload"],
  ["cta_banner", "default"]
] as const;

export function homePath(language: PublicHomeLanguage) {
  return language === defaultPublicHomeLanguage ? "/" : `/${language}`;
}

export function homeDirection(language: PublicHomeLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export async function suppressUnrelatedPublicPopup(page: Page) {
  await page.addInitScript(() => {
    const prototype = Storage.prototype as Storage & {
      __taskedinPublicHomePopupSuppressed?: boolean;
    };
    if (prototype.__taskedinPublicHomePopupSuppressed) return;
    const originalGetItem = prototype.getItem;
    prototype.getItem = function getItem(key: string) {
      if (/^taskedin:popup:(?:persistent|session):/.test(key)) return "1";
      return originalGetItem.call(this, key);
    };
    Object.defineProperty(prototype, "__taskedinPublicHomePopupSuppressed", { value: true });
  });
}

export async function openPublicHome(
  page: Page,
  language: PublicHomeLanguage,
  width: number,
  height = 1_000
) {
  await page.setViewportSize({ width, height });
  const path = homePath(language);
  await suppressUnrelatedPublicPopup(page);
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.ok(), `Home ${language} returned ${response?.status()}`).toBe(true);
  await expect(page.locator(".site-shell")).toHaveAttribute("lang", language);
  await expect(page.locator(".site-shell")).toHaveAttribute("dir", homeDirection(language));
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", homeDirection(language));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true", {
    timeout: 15_000
  });
  await page.evaluate(async () => document.fonts.ready);
  const popupClose = page.locator(".promotional-popup__close");
  if ((await popupClose.count()) > 0 && (await popupClose.isVisible())) {
    await popupClose.click();
    await expect(page.locator(".promotional-popup")).toHaveCount(0);
  }
  const heroRotations = page.locator(".home-hero [data-managed-rotation-measured]");
  if ((await heroRotations.count()) > 0) {
    await expect(page.locator('.home-hero [data-managed-rotation-measured="false"]')).toHaveCount(
      0
    );
  }
}

export async function expectPublicHomeSectionOrder(page: Page) {
  const actual = await page.locator("main .home-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".home-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );

  expect(actual).toEqual(publicHomeSectionOrder);
}

export async function expectCompletePublicHomeComposition(page: Page) {
  const actual = await page.locator("main .home-section").evaluateAll((sections) =>
    sections.map((section) => {
      const widget = section.querySelector<HTMLElement>(".home-widget");
      return [widget?.dataset.widgetKey ?? "", widget?.dataset.widgetPreset ?? ""];
    })
  );
  const normalize = (entries: readonly (readonly string[])[]) =>
    entries
      .map((entry) => [...entry])
      .sort(([leftKey, leftPreset], [rightKey, rightPreset]) => {
        return `${leftKey}:${leftPreset}`.localeCompare(`${rightKey}:${rightPreset}`);
      });

  expect(actual).toHaveLength(publicHomeSectionOrder.length);
  expect(normalize(actual)).toEqual(normalize(publicHomeSectionOrder));
}

export async function expectNoHorizontalOverflow(page: Page) {
  await page.waitForLoadState("load");
  await page.evaluate(async () => document.fonts.ready);

  const dimensions = await page.evaluate(() => ({
    body: document.body.scrollWidth,
    document: document.documentElement.scrollWidth,
    offenders: Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .flatMap((element) => {
        const box = element.getBoundingClientRect();
        return box.left < -1 || box.right > document.documentElement.clientWidth + 1
          ? [
              {
                box: [Math.round(box.left), Math.round(box.right)],
                className: element.className,
                tag: element.tagName.toLowerCase()
              }
            ]
          : [];
      })
      .slice(0, 12),
    viewport: document.documentElement.clientWidth
  }));

  expect(dimensions.body, JSON.stringify(dimensions.offenders)).toBeLessThanOrEqual(
    dimensions.viewport + 1
  );
  expect(dimensions.document, JSON.stringify(dimensions.offenders)).toBeLessThanOrEqual(
    dimensions.viewport + 1
  );
}

export async function expectHeroMediaWithinSection(page: Page) {
  await page
    .locator(".home-hero__device")
    .first()
    .evaluate(async (device) => {
      await Promise.all(
        device.getAnimations().map((animation) => animation.finished.catch(() => undefined))
      );
    });

  const geometry = await page.locator(".home-section--hero--homeHeroV2").evaluate((section) => {
    const sectionBox = section.getBoundingClientRect();
    const visibleMedia = Array.from(
      section.querySelectorAll<HTMLElement>(
        ".home-hero__device img, .home-hero__device .empty-media, .home-hero__device-fade"
      )
    )
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0)
      .map((box) => ({ bottom: box.bottom, left: box.left, right: box.right, top: box.top }));
    return {
      media: visibleMedia,
      section: {
        bottom: sectionBox.bottom,
        left: sectionBox.left,
        right: sectionBox.right,
        top: sectionBox.top
      }
    };
  });

  expect(geometry.media.length).toBeGreaterThan(0);
  for (const box of geometry.media) {
    expect(box.top).toBeGreaterThanOrEqual(geometry.section.top - 1);
    expect(box.bottom).toBeLessThanOrEqual(geometry.section.bottom + 1);
  }
}

export async function expectShowcaseControlsWithinViewport(page: Page) {
  const controls = page.locator(".home-showcase-rail .home-carousel__controls");
  await expect(controls).toBeVisible();
  const geometry = await controls.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, viewport: document.documentElement.clientWidth };
  });
  expect(geometry.left).toBeGreaterThanOrEqual(-1);
  expect(geometry.right).toBeLessThanOrEqual(geometry.viewport + 1);
}

export async function expectVisibleElementsDoNotOverlap(page: Page, selector: string) {
  const overlaps = await page.locator(selector).evaluateAll((elements) => {
    const boxes = elements
      .filter((element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          box.width > 0 &&
          box.height > 0
        );
      })
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          bottom: box.bottom,
          label:
            element.getAttribute("aria-label") || element.textContent?.trim() || element.tagName,
          left: box.left,
          right: box.right,
          top: box.top
        };
      });
    return boxes.flatMap((left, leftIndex) =>
      boxes.slice(leftIndex + 1).flatMap((right) => {
        const horizontal = Math.min(left.right, right.right) - Math.max(left.left, right.left);
        const vertical = Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top);
        return horizontal > 1 && vertical > 1 ? [[left.label, right.label]] : [];
      })
    );
  });

  expect(overlaps).toEqual([]);
}

export async function expectBreakpointNavigation(page: Page, width: number) {
  const desktopNavigation = page.locator(".shell-nav--responsive");
  const mobileTrigger = page.locator(".shell-menu-button");

  if (width >= 840) {
    await expect(desktopNavigation).toBeVisible();
    await expect(mobileTrigger).toBeHidden();
  } else {
    await expect(desktopNavigation).toBeHidden();
    await expect(mobileTrigger).toBeVisible();
  }
}

type MediaDimensions = {
  boxHeight: number;
  boxWidth: number;
  height: string | null;
  width: string | null;
};

async function readMediaDimensions(page: Page): Promise<MediaDimensions[]> {
  return page.locator("main img").evaluateAll((images: HTMLImageElement[]) =>
    images.flatMap((image) => {
      if (image.getAttribute("alt") === "") return [];
      const boxWidth = image.offsetWidth;
      const boxHeight = image.offsetHeight;
      return boxWidth > 0 && boxHeight > 0
        ? [
            {
              boxHeight,
              boxWidth,
              height: image.getAttribute("height"),
              width: image.getAttribute("width")
            }
          ]
        : [];
    })
  );
}

export async function expectStableMediaDimensions(page: Page) {
  const before = await readMediaDimensions(page);
  expect(before.length).toBeGreaterThan(0);
  for (const media of before) {
    expect(Number(media.width)).toBeGreaterThan(0);
    expect(Number(media.height)).toBeGreaterThan(0);
    expect(media.boxWidth).toBeGreaterThan(0);
    expect(media.boxHeight).toBeGreaterThan(0);
  }

  await page.waitForTimeout(150);
  expect(await readMediaDimensions(page)).toEqual(before);
}

export async function expectCmsActionSafety(page: Page, language: PublicHomeLanguage) {
  const { path } = await publishedHome(page, language);
  for (const slug of ["pricing", "contact-us", "blogs", "faqs"]) {
    await expect(page.locator(`main a[href="${path(slug)}"]`).first()).toBeVisible();
  }

  await expect(page.locator('a[href*="example.invalid"], a[href^="#"]')).toHaveCount(0);
  const hero = page.locator(".home-hero");
  const primaryLabel = language === "ar" ? "ابدأ مجانًا" : "Get Started for Free";
  const secondaryLabel = language === "ar" ? "احجز عرضًا توضيحيًا" : "Book a Demo";
  const primaryAction = hero.getByRole("link", { name: primaryLabel });
  const primaryHref = await primaryAction.getAttribute("href");
  if (primaryHref?.startsWith("https://")) {
    await expect(primaryAction).toHaveAttribute("target", "_blank");
    await expect(primaryAction).toHaveAttribute("rel", /noopener/);
  } else {
    expect(primaryHref).toBe(path("pricing"));
    expect(await primaryAction.getAttribute("target")).toBeNull();
    expect(await primaryAction.getAttribute("rel")).toBeNull();
  }
  await expect(hero.getByRole("link", { name: secondaryLabel })).toHaveAttribute(
    "href",
    path("contact-us")
  );

  const showcaseActions = page.locator(`.home-showcase-rail a[href="${path("features")}"]`);
  await expect(showcaseActions.first()).toBeVisible();
  expect(await showcaseActions.count()).toBeGreaterThan(0);

  const solutionLabel = language === "ar" ? "ابدأ الآن ←" : "Get Started →";
  await expect(
    page.locator(".home-solution-panel").first().getByRole("link", { name: solutionLabel })
  ).toHaveAttribute("href", /^https:\/\//);

  await expect(page.locator(".home-pricing a").first()).toBeVisible();
  await expect(page.locator(".home-company-profile")).toBeVisible();
  const companyProfileAction = page.locator(".home-company-profile a");
  expect(await companyProfileAction.count()).toBeLessThanOrEqual(1);
  if ((await companyProfileAction.count()) === 1) {
    await expect(companyProfileAction).toBeVisible();
  }
  const storeBadges = page.locator(".home-store-badges");
  await expect(storeBadges).toHaveCount(1);
  await expect(
    storeBadges.locator(":scope > a, :scope > .home-store-badges__placeholder")
  ).toHaveCount(2);
  expect(await page.locator("footer.shell-footer a").count()).toBeGreaterThan(0);
  await expectNoUnsafePublicCtas(page);
}

export async function expectNoUnsafePublicCtas(page: Page) {
  const unsafe = await page.locator("a[href]").evaluateAll((anchors) =>
    anchors.flatMap((anchor) => {
      const href = anchor.getAttribute("href")?.trim() ?? "";
      return !href || href === "#" || href.startsWith("//") || /^javascript:/i.test(href)
        ? [href]
        : [];
    })
  );
  expect(unsafe).toEqual([]);
}

export async function expectPublicColorSchemeControl(page: Page) {
  const trigger = page.locator("[data-public-color-scheme-trigger]");
  await expect(trigger).toBeVisible();
  await expect(trigger).toBeEnabled();
  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await expect(page.locator("[data-public-color-scheme-option]")).toHaveCount(3);
}
