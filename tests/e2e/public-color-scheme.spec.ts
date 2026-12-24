import { expect, request as playwrightRequest, test, type Page } from "@playwright/test";

import { paintedButtonSurface } from "./helpers/painted-button-surface";
import { createPopupCampaignFixture } from "./helpers/popup-campaign";
import {
  ADMIN_COLOR_SCHEME_COOKIE,
  PUBLIC_COLOR_SCHEME_COOKIE,
  choosePublicColorScheme,
  expectEffectivePublicColorScheme,
  expectPublicColorSchemeMenuInsideViewport,
  expectPublicRoutePainted,
  expectPublicSchemeInServerHtml,
  firstDetailPath,
  openPublicColorSchemeMenu,
  publicBaseUrl,
  publicColorSchemeAnimations,
  publicColorSchemeOption,
  publicColorSchemeRoot,
  publicColorSchemeRouteCases,
  publicColorSchemeTrigger,
  publicColorSchemeWidths,
  setPublicColorScheme,
  suppressPublicPopup
} from "./helpers/public-color-scheme";
import { blogsPath } from "./helpers/public-blogs";
import { featuresPath } from "./helpers/public-features";
import { defaultPublicHomeLanguage, homePath } from "./helpers/public-home";
import { pricingPath, publishedPlanCount } from "./helpers/public-pricing";

test.describe.configure({ mode: "serial" });

function normalizeSerializedCssValue(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s*,\s*/g, ",");
}

test("normalizes only insignificant serialized CSS function whitespace", () => {
  const compact = "color-mix(in srgb, #82c5c3 86%, #fff)";
  const spaced = "color-mix( in srgb, #82c5c3 86%, #fff )";

  expect(normalizeSerializedCssValue(spaced)).toBe(normalizeSerializedCssValue(compact));
  expect(normalizeSerializedCssValue("color-mix(in srgb, #82c5c3 85%, #fff)")).not.toBe(
    normalizeSerializedCssValue(compact)
  );
  expect(normalizeSerializedCssValue("color-mix(in srgb, #72b5b3 86%, #fff)")).not.toBe(
    normalizeSerializedCssValue(compact)
  );
  expect(normalizeSerializedCssValue("linear-gradient(#82c5c3, #fff)")).not.toBe(
    normalizeSerializedCssValue(compact)
  );
});

async function openThemeHome(page: Page, language: "ar" | "en" = "en") {
  const path = homePath(language);
  await suppressPublicPopup(page, path);
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.ok()).toBe(true);
  await expect(publicColorSchemeTrigger(page)).toBeVisible();
  return response;
}

type HomeBlockPaletteSnapshot = {
  ctaActionBackground: string;
  ctaActionColor: string;
  ctaDescriptionColor: string;
  ctaHeadingColor: string;
  ctaSupportColor: string;
  featuresCardBackground: string;
  featuresDescriptionColor: string;
  heroBackground: string;
  heroWavePalette: string[];
  mobileShowcaseBackground: string;
  mobileShowcaseDescriptionColor: string;
  mobileShowcaseHeadingColor: string;
  mobileShowcaseQrBackground: string;
  mobileShowcaseQrColor: string;
  pricingActionBackgrounds: string[];
  pricingActionColors: string[];
  pricingCardBackgrounds: string[];
  pricingHighlightedCopyColors: string[];
  pricingToggleBackground: string | null;
  protectedMediaFilters: string[];
  showcaseCardBackgrounds: string[];
  storeDownloadBackground: string;
  storeRayPalette: string[];
};

async function homeBlockPaletteSnapshot(page: Page): Promise<HomeBlockPaletteSnapshot> {
  // Offscreen content-visibility sections can retain their previous painted palette.
  // Visit the sections before sampling their cards, controls and managed text.
  for (const selector of [
    ".home-showcase-rail",
    ".features-wheel-compact-stack__item",
    ".home-pricing__grid",
    ".home-mobile-showcase .download-qr",
    ".home-cta__action-column"
  ]) {
    await page.locator(selector).first().scrollIntoViewIfNeeded();
  }
  const ctaActionBackground = await paintedButtonSurface(
    page.locator(".home-cta__action-column .cms-link").first()
  );
  // The canvas engine activates near the viewport; sample its palette after activation.
  const rays = page.locator(".home-store-download__backdrop .home-store-falling-rays");
  await rays.scrollIntoViewIfNeeded();
  await expect(rays).toHaveAttribute("data-falling-rays-ready", "true");
  // Returning from the banner reactivates the hero canvas. Sample the settled
  // opacity in every scheme, including when the offscreen grid was suspended.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(".home-hero__backdrop")).toHaveAttribute(
    "data-hero-sine-enhanced",
    "true"
  );
  await page.locator(".home-hero__sine-grid").evaluate(async (grid) => {
    await Promise.all(grid.getAnimations().map((animation) => animation.finished));
  });
  const snapshot = await page.evaluate(() => {
    const style = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(`Missing Home palette target: ${selector}`);
      return getComputedStyle(element);
    };
    const background = (selector: string) => {
      const computed = style(selector);
      return `${computed.backgroundColor}|${computed.backgroundImage}`;
    };
    const color = (selector: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Missing canvas context for Home palette sampling");
      context.fillStyle = style(selector).color;
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      return `rgb(${red}, ${green}, ${blue})`;
    };
    const wavePalette = (selector: string) => {
      const computed = style(selector);
      return [
        computed.getPropertyValue("--home-sine-grid-stroke").trim(),
        computed.getPropertyValue("--home-sine-grid-glow-leading").trim(),
        computed.getPropertyValue("--home-sine-grid-glow-peak").trim(),
        computed.getPropertyValue("--home-sine-grid-glow-trailing").trim(),
        computed.opacity
      ];
    };
    const rayPalette = (selector: string) => {
      const computed = style(selector);
      const token = (name: string) => computed.getPropertyValue(name).trim();
      return [
        token("--home-store-ray-base"),
        token("--home-store-ray-primary"),
        token("--home-store-ray-secondary"),
        computed.opacity
      ];
    };

    return {
      ctaActionColor: style(".home-cta__action-column .cms-link").color,
      ctaDescriptionColor: color(".home-cta .cms-section-heading__description p"),
      ctaHeadingColor: color(".home-cta .cms-section-heading h2"),
      ctaSupportColor: color(".home-cta__support-note"),
      featuresCardBackground: style(".features-wheel-compact-stack__item .features-wheel-card")
        .backgroundColor,
      featuresDescriptionColor: style(".features-wheel-card__description").color,
      heroBackground: background(".home-section--hero--homeHeroV2"),
      heroWavePalette: wavePalette(".home-section--hero--homeHeroV2 .home-hero__sine-grid"),
      mobileShowcaseBackground: background(".home-mobile-showcase"),
      mobileShowcaseDescriptionColor: color(
        ".home-mobile-showcase .cms-section-heading__description p"
      ),
      mobileShowcaseHeadingColor: color(".home-mobile-showcase .cms-section-heading h2"),
      mobileShowcaseQrBackground: style(".home-mobile-showcase .download-qr").backgroundColor,
      mobileShowcaseQrColor: color(".home-mobile-showcase .download-qr"),
      pricingActionBackgrounds: Array.from(
        document.querySelectorAll<HTMLElement>(".home-pricing__card > .cms-link")
      ).map((element) => getComputedStyle(element).backgroundColor),
      pricingActionColors: Array.from(
        document.querySelectorAll<HTMLElement>(".home-pricing__card > .cms-link")
      ).map((element) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Missing canvas context for pricing action sampling");
        context.fillStyle = getComputedStyle(element).color;
        context.fillRect(0, 0, 1, 1);
        const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
        return `rgb(${red}, ${green}, ${blue})`;
      }),
      pricingCardBackgrounds: Array.from(
        document.querySelectorAll<HTMLElement>(".home-pricing__card")
      ).map((element) => {
        const computed = getComputedStyle(element);
        return `${computed.backgroundColor}|${computed.backgroundImage}`;
      }),
      pricingHighlightedCopyColors: [
        ".home-pricing__card[data-highlighted='true'] .home-pricing__plan-name",
        ".home-pricing__card[data-highlighted='true'] [data-quote-summary] > strong",
        ".home-pricing__card[data-highlighted='true'] [data-quote-summary] > p",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__price strong",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__price del",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__billing-note",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__description",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__features h4",
        ".home-pricing__card[data-highlighted='true'] .home-pricing__features li"
      ]
        .filter((selector) => document.querySelector(selector))
        .map(color),
      pricingToggleBackground: document.querySelector(".home-pricing__billing")
        ? background(".home-pricing__billing")
        : null,
      protectedMediaFilters: Array.from(
        document.querySelectorAll<HTMLElement>(
          ".home-hero__device img, .home-showcase-rail .home-card__media img, .features-wheel-card__media img, .home-app-layout--mobile-showcase img, .home-app-layout--store-download img"
        )
      ).map((element) => getComputedStyle(element).filter),
      showcaseCardBackgrounds: Array.from(
        document.querySelectorAll<HTMLElement>(".home-showcase-rail .home-card")
      )
        .slice(0, 8)
        .map((element) => getComputedStyle(element).backgroundColor),
      storeDownloadBackground: background(".home-section--app_store_links--storeDownload"),
      storeRayPalette: rayPalette(".home-store-download__backdrop .home-store-falling-rays")
    };
  });

  return {
    ...snapshot,
    ctaActionBackground,
    heroWavePalette: snapshot.heroWavePalette.map((value, index) =>
      index < 4 ? normalizeSerializedCssValue(value) : value
    ),
    storeRayPalette: snapshot.storeRayPalette.map((value, index) =>
      index < 3 ? normalizeSerializedCssValue(value) : value
    )
  };
}

function computedRgb(value: string) {
  const modernSrgb = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i);
  if (modernSrgb) {
    return modernSrgb.slice(1, 4).map((channel) => Number(channel) * 255);
  }
  const channels = value
    .match(/[\d.]+/g)
    ?.slice(0, 3)
    .map(Number);
  if (!channels || channels.length !== 3) throw new Error(`Unsupported computed color: ${value}`);
  return channels;
}

function relativeLuminance(value: string) {
  const [red, green, blue] = computedRgb(value).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
  });
  return red! * 0.2126 + green! * 0.7152 + blue! * 0.0722;
}

function contrastRatio(foreground: string, background: string) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (left, right) => right - left
  );
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

test("missing, invalid, and Admin-only cookies render the public System preference in SSR", async ({
  page
}) => {
  await page.context().clearCookies();
  let response = await openThemeHome(page);
  await expectPublicSchemeInServerHtml(response, "system");

  await page
    .context()
    .addCookies([{ name: PUBLIC_COLOR_SCHEME_COOKIE, url: publicBaseUrl(), value: "unsupported" }]);
  response = await page.goto(`${homePath("en")}?theme-case=invalid`);
  await expectPublicSchemeInServerHtml(response, "system");

  await page.context().clearCookies();
  await page
    .context()
    .addCookies([{ name: ADMIN_COLOR_SCHEME_COOKIE, url: publicBaseUrl(), value: "dark" }]);
  response = await page.goto(`${homePath("en")}?theme-case=admin-only`);
  await expectPublicSchemeInServerHtml(response, "system");
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-color-scheme", "system");
});

test("explicit Light and Dark persist across public navigation and reload", async ({ page }) => {
  await openThemeHome(page);
  for (const preference of ["dark", "light"] as const) {
    await choosePublicColorScheme(page, preference);
    await page.goto(pricingPath("en"), { waitUntil: "domcontentloaded" });
    await expect(publicColorSchemeRoot(page)).toHaveAttribute(
      "data-public-color-scheme",
      preference
    );
    await expectEffectivePublicColorScheme(page, preference);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(publicColorSchemeOption(page, preference)).toHaveAttribute("aria-checked", "true");
  }
});

test("System follows live OS changes without mutating its cookie", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openThemeHome(page);
  await choosePublicColorScheme(page, "dark");
  await choosePublicColorScheme(page, "system");
  await expectEffectivePublicColorScheme(page, "light");
  const lightCanvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.emulateMedia({ colorScheme: "dark" });
  await expectEffectivePublicColorScheme(page, "dark");
  const darkCanvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(darkCanvas).not.toBe(lightCanvas);
  expect(
    (await page.context().cookies()).find(({ name }) => name === PUBLIC_COLOR_SCHEME_COOKIE)?.value
  ).toBe("system");
});

test("the requested Home blocks use complete Dark and System-dark palettes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.setViewportSize({ height: 900, width: 390 });
  await openThemeHome(page);
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  const planCount = await publishedPlanCount(page, "pricing_teaser");

  await choosePublicColorScheme(page, "light");
  const light = await homeBlockPaletteSnapshot(page);

  await choosePublicColorScheme(page, "dark");
  const dark = await homeBlockPaletteSnapshot(page);

  expect(dark.heroBackground).not.toBe(light.heroBackground);
  expect(dark.featuresCardBackground).not.toBe(light.featuresCardBackground);
  expect(dark.featuresDescriptionColor).not.toBe(light.featuresDescriptionColor);
  expect(dark.storeDownloadBackground).not.toBe(light.storeDownloadBackground);
  expect(dark.mobileShowcaseBackground).not.toBe(light.mobileShowcaseBackground);
  expect(dark.mobileShowcaseQrBackground).not.toBe(light.mobileShowcaseQrBackground);
  expect(relativeLuminance(dark.mobileShowcaseHeadingColor)).toBeGreaterThan(0.8);
  expect(
    relativeLuminance(dark.mobileShowcaseDescriptionColor),
    `Expected light Dark-mode mobile-showcase copy, received ${dark.mobileShowcaseDescriptionColor}`
  ).toBeGreaterThan(0.5);
  expect(relativeLuminance(dark.mobileShowcaseQrColor)).toBeGreaterThan(0.8);
  expect(light.pricingCardBackgrounds).toHaveLength(planCount);
  expect(dark.pricingCardBackgrounds).toHaveLength(planCount);
  expect(dark.pricingCardBackgrounds).not.toEqual(light.pricingCardBackgrounds);
  expect(new Set(dark.pricingCardBackgrounds).size).toBeGreaterThanOrEqual(Math.min(2, planCount));
  if (light.pricingToggleBackground)
    expect(dark.pricingToggleBackground).not.toBe(light.pricingToggleBackground);
  else expect(dark.pricingToggleBackground).toBeNull();
  expect(dark.pricingHighlightedCopyColors.length).toBeGreaterThanOrEqual(4);
  expect(dark.pricingHighlightedCopyColors.every((value) => relativeLuminance(value) > 0.8)).toBe(
    true
  );
  expect(dark.pricingActionBackgrounds).toHaveLength(planCount);
  expect(dark.pricingActionColors).toHaveLength(planCount);
  dark.pricingActionColors.forEach((foreground, index) => {
    expect(
      contrastRatio(foreground, dark.pricingActionBackgrounds[index]!),
      `Expected contrast-safe Dark pricing action ${index + 1}`
    ).toBeGreaterThanOrEqual(4.5);
  });
  expect(dark.heroWavePalette).not.toEqual(light.heroWavePalette);
  expect(dark.storeRayPalette).not.toEqual(light.storeRayPalette);
  expect(dark.heroWavePalette.slice(0, 4).every(Boolean)).toBe(true);
  expect(dark.storeRayPalette.slice(0, 3).every(Boolean)).toBe(true);
  expect(Number(dark.heroWavePalette.at(-1))).toBeLessThanOrEqual(0.5);
  expect(Number(dark.storeRayPalette.at(-1))).toBeGreaterThan(Number(light.storeRayPalette.at(-1)));
  expect(Number(dark.storeRayPalette.at(-1))).toBeLessThanOrEqual(0.9);
  expect(dark.ctaActionBackground).not.toBe(light.ctaActionBackground);
  expect(relativeLuminance(light.ctaHeadingColor)).toBeGreaterThan(0.8);
  expect(contrastRatio(light.ctaActionColor, light.ctaActionBackground)).toBeGreaterThanOrEqual(
    4.5
  );
  expect(relativeLuminance(dark.ctaHeadingColor)).toBeGreaterThan(0.8);
  expect(
    relativeLuminance(dark.ctaDescriptionColor),
    `Expected light Dark-mode CTA copy, received ${dark.ctaDescriptionColor}`
  ).toBeGreaterThan(0.5);
  expect(
    relativeLuminance(dark.ctaSupportColor),
    `Expected a light Dark-mode CTA support color, received ${dark.ctaSupportColor}`
  ).toBeGreaterThan(0.5);
  expect(dark.showcaseCardBackgrounds.length).toBeGreaterThanOrEqual(4);
  expect(new Set(dark.showcaseCardBackgrounds).size).toBe(dark.showcaseCardBackgrounds.length);
  expect(contrastRatio(dark.ctaActionColor, dark.ctaActionBackground)).toBeGreaterThanOrEqual(4.5);
  expect(dark.protectedMediaFilters.length).toBeGreaterThan(0);
  for (const filter of dark.protectedMediaFilters) {
    expect(filter).not.toContain("invert(");
    expect(filter).not.toContain("hue-rotate(");
  }

  await choosePublicColorScheme(page, "system");
  expect(await homeBlockPaletteSnapshot(page)).toEqual(dark);
});

test("pointer and keyboard selections reveal from their activation coordinates", async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.setViewportSize({ height: 800, width: 1000 });
  await openThemeHome(page);
  await choosePublicColorScheme(page, "light");

  await openPublicColorSchemeMenu(page);
  const darkOption = publicColorSchemeOption(page, "dark");
  const pointerBox = await darkOption.boundingBox();
  expect(pointerBox).not.toBeNull();
  await darkOption.click({ position: { x: 18, y: 16 } });
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-theme-transition", /.+/);
  expect(await publicColorSchemeAnimations(page)).toEqual(
    expect.arrayContaining([
      { name: "public-theme-reveal", pseudoElement: "::view-transition-new(root)" }
    ])
  );
  let reveal = await revealGeometry(page);
  expect(Math.abs(reveal.x - (pointerBox!.x + 18))).toBeLessThanOrEqual(4);
  expect(Math.abs(reveal.y - (pointerBox!.y + 16))).toBeLessThanOrEqual(4);
  expectRevealRadius(reveal, 1000, 800);
  await expect(publicColorSchemeRoot(page)).not.toHaveAttribute(
    "data-public-theme-transition",
    /.+/,
    { timeout: 2000 }
  );

  await publicColorSchemeTrigger(page).focus();
  await page.keyboard.press("Enter");
  const lightOption = publicColorSchemeOption(page, "light");
  const keyboardBox = await lightOption.boundingBox();
  expect(keyboardBox).not.toBeNull();
  await lightOption.focus();
  await page.keyboard.press("Enter");
  reveal = await revealGeometry(page);
  expect(Math.abs(reveal.x - (keyboardBox!.x + keyboardBox!.width / 2))).toBeLessThanOrEqual(4);
  expect(Math.abs(reveal.y - (keyboardBox!.y + keyboardBox!.height / 2))).toBeLessThanOrEqual(4);
  expectRevealRadius(reveal, 1000, 800);
  await expect(publicColorSchemeTrigger(page)).toBeFocused();
});

test("rapid selection, API failures, rejected completion, and reduced motion clean up", async ({
  page
}) => {
  // Each failure mode reloads the app and waits for a fresh interactive header.
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await openThemeHome(page);
  await choosePublicColorScheme(page, "light");
  await choosePublicColorScheme(page, "dark");
  await choosePublicColorScheme(page, "light");
  await expect(publicColorSchemeRoot(page)).not.toHaveAttribute(
    "data-public-theme-transition",
    /.+/,
    { timeout: 2000 }
  );

  await page.addInitScript(() => {
    const mode = sessionStorage.getItem("public-theme-transition-failure");
    if (!mode) return;
    if (mode === "unsupported") {
      Object.defineProperty(document, "startViewTransition", {
        configurable: true,
        value: undefined
      });
      return;
    }
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: (update: () => void) => {
        if (mode === "throws") throw new Error("synthetic transition failure");
        update();
        return {
          finished: Promise.reject(new Error("synthetic finished rejection")),
          ready: Promise.resolve(),
          skipTransition() {},
          updateCallbackDone: Promise.resolve()
        };
      }
    });
  });
  for (const failure of ["unsupported", "throws", "rejects"] as const) {
    await page.evaluate((mode) => {
      sessionStorage.setItem("public-theme-transition-failure", mode);
    }, failure);
    await page.reload({ waitUntil: "domcontentloaded" });
    await choosePublicColorScheme(page, "dark");
    await expect(publicColorSchemeRoot(page)).not.toHaveAttribute(
      "data-public-theme-transition",
      /.+/,
      { timeout: 2000 }
    );
    await choosePublicColorScheme(page, "light");
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await choosePublicColorScheme(page, "dark");
  await expect(publicColorSchemeRoot(page)).not.toHaveAttribute(
    "data-public-theme-transition",
    /.+/
  );
});

test("same-option reselection cancels an active reveal even when cancellation throws", async ({
  page
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: (update: () => void) => {
        update();
        return {
          finished: new Promise<void>(() => undefined),
          ready: Promise.resolve(),
          skipTransition() {
            document.documentElement.dataset.publicThemeSkipAttempted = "true";
            throw new Error("synthetic skip failure");
          },
          updateCallbackDone: Promise.resolve()
        };
      }
    });
  });
  await openThemeHome(page);
  await choosePublicColorScheme(page, "light");
  await choosePublicColorScheme(page, "dark");
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-theme-transition", /.+/);

  await openPublicColorSchemeMenu(page);
  await publicColorSchemeOption(page, "dark").click();

  await expect(publicColorSchemeRoot(page)).toHaveAttribute(
    "data-public-theme-skip-attempted",
    "true"
  );
  await expect(publicColorSchemeRoot(page)).not.toHaveAttribute(
    "data-public-theme-transition",
    /.+/
  );
  await expect(publicColorSchemeOption(page, "dark")).toHaveAttribute("aria-checked", "true");
});

test("appearance menu restores focus and stays contained in LTR, RTL, and compact widths", async ({
  page
}) => {
  test.setTimeout(90_000);
  for (const language of ["en", "ar"] as const) {
    const path = homePath(language);
    await suppressPublicPopup(page, path);
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(publicColorSchemeRoot(page)).toHaveAttribute(
      "dir",
      language === "ar" ? "rtl" : "ltr"
    );
    for (const width of publicColorSchemeWidths) {
      await page.setViewportSize({ height: 900, width });
      await expectPublicColorSchemeMenuInsideViewport(page);
      await expect(publicColorSchemeTrigger(page)).toBeFocused();
    }
  }
});

test("cookie-selected Dark and System-dark render complete first paint without JavaScript", async ({
  browser
}) => {
  for (const preference of ["dark", "system"] as const) {
    const context = await browser.newContext({
      baseURL: publicBaseUrl(),
      colorScheme: "dark",
      javaScriptEnabled: false
    });
    await setPublicColorScheme(context, preference);
    const page = await context.newPage();
    const path = preference === "dark" ? homePath("en") : pricingPath("ar");
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    await expectPublicSchemeInServerHtml(response, preference);
    await expectEffectivePublicColorScheme(page, "dark");
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main section")).not.toHaveCount(0);
    await context.close();
  }
});

async function expectDownloadChooserPainted(page: Page) {
  // Use the current Home widget ID without following its QR link and incrementing scan counts.
  const href = await page.locator(".home-mobile-showcase a.download-qr").getAttribute("href");
  expect(href).toMatch(/^https?:\/\//);
  const path = new URL(href!).pathname;
  expect(path).toMatch(/^\/app-download\/[A-Za-z0-9_-]+$/);
  for (const language of ["ar", "en"] as const) {
    await expectPublicRoutePainted(page, {
      path: path + "/options?lang=" + language,
      width: 390,
      surface: {
        selector: 'section[aria-labelledby="app-download-title"]',
        token: "--color-surface-elevated"
      }
    });
    const chooser = page.locator('main[lang="' + language + '"]');
    await expect(chooser.getByRole("heading", { level: 1 })).toHaveText(
      language === "ar" ? "اختر متجر التطبيقات" : "Choose your store"
    );
  }
}

test("Dark mode paints every public route family across locales and Material widths", async ({
  page
}) => {
  test.setTimeout(180_000);
  await setPublicColorScheme(page.context(), "dark");
  for (const route of publicColorSchemeRouteCases) {
    await expectPublicRoutePainted(page, route);
    if (route.label === "Home") await expectDownloadChooserPainted(page);
    if (route.label === "About") {
      // Reasons and Principles share the elevated surface. Reasons paints it in a gradient.
      const surface = await page
        .locator(route.surface.selector)
        .first()
        .evaluate((card) => getComputedStyle(card).backgroundColor);
      await expect
        .poll(() =>
          page
            .locator(".about-card--aboutReasons")
            .first()
            .evaluate((card) => getComputedStyle(card).backgroundImage)
        )
        .toContain(surface + " 56%");
    }
  }

  const featureDetail = await firstDetailPath(page, featuresPath("en"), ".features-card__action a");
  await expectPublicRoutePainted(page, { language: "en", path: featureDetail, width: 1440 });
  const blogPost = await firstDetailPath(page, blogsPath("ar"), ".blogs-index-card__link");
  await expectPublicRoutePainted(page, { language: "ar", path: blogPost, width: 768 });
});

test("an active promotional popup inherits Dark mode without changing campaign behavior", async ({
  page
}) => {
  const api = await playwrightRequest.newContext();
  const fixture = await createPopupCampaignFixture(api, {
    delayMs: 0,
    label: "public-color-scheme",
    targetPurpose: "PRICING"
  });
  try {
    await setPublicColorScheme(page.context(), "dark");
    await page.goto(fixture.targetPath.en, { waitUntil: "load" });
    const dialog = page.getByRole("dialog").filter({ hasText: "public-color-scheme-" });
    await expect(dialog).toBeVisible();
    await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-color-scheme", "dark");
    await expectEffectivePublicColorScheme(page, "dark");
    await expect(dialog.locator(".promotional-popup__close")).toBeVisible();
  } finally {
    await fixture.cleanup();
    await api.dispose();
  }
});

async function revealGeometry(page: Page) {
  return publicColorSchemeRoot(page).evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      radius: Number.parseFloat(styles.getPropertyValue("--public-theme-reveal-radius")),
      x: Number.parseFloat(styles.getPropertyValue("--public-theme-reveal-x")),
      y: Number.parseFloat(styles.getPropertyValue("--public-theme-reveal-y"))
    };
  });
}

function expectRevealRadius(
  reveal: Readonly<{ radius: number; x: number; y: number }>,
  width: number,
  height: number
) {
  expect(reveal.radius).toBeGreaterThanOrEqual(
    Math.hypot(Math.max(reveal.x, width - reveal.x), Math.max(reveal.y, height - reveal.y)) - 1
  );
}

test("the route helpers retain the configured default-language model", () => {
  expect(homePath(defaultPublicHomeLanguage)).toBe("/");
});
