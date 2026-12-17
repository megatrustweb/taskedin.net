import { expect, test, type Page, type Request } from "@playwright/test";

import {
  defaultPublicHomeLanguage,
  homeDirection,
  homePath,
  openPublicHome
} from "./helpers/public-home";
import { contactPath } from "./helpers/public-contact";
import { onboardingPath } from "./helpers/public-onboarding";
import { pricingPath } from "./helpers/public-pricing";

function isReactServerComponentRequest(request: Request, pathname: string) {
  const url = new URL(request.url());
  return (
    url.pathname === pathname && (request.headers().rsc === "1" || url.searchParams.has("_rsc"))
  );
}

function visibleRouteLink(page: Page, pathname: string) {
  return page.locator(`a[href="${pathname}"]:visible`).first();
}

async function primaryNavigationTypography(page: Page) {
  return page
    .locator(
      ".shell-nav-list > .shell-nav-item .cms-link, .shell-nav-list > .shell-nav-item .shell-group-trigger"
    )
    .first()
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        family: style.fontFamily,
        size: style.fontSize,
        weight: style.fontWeight
      };
    });
}

async function expectActiveLocaleTypography(page: Page, language: "ar" | "en") {
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator("html")).toHaveAttribute("dir", homeDirection(language));
  const localeTypography = await page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>(".site-shell");
    const navigationItem = document.querySelector<HTMLElement>(
      ".shell-nav-list > .shell-nav-item .cms-link, .shell-nav-list > .shell-nav-item .shell-group-trigger"
    );
    if (!shell || !navigationItem) return null;
    return {
      bodyFamily: getComputedStyle(shell).getPropertyValue("--font-body").trim(),
      navigationFamily: getComputedStyle(navigationItem).fontFamily,
      shellDirection: shell.dir,
      shellLanguage: shell.lang
    };
  });
  expect(localeTypography).not.toBeNull();
  const expectedFamily = language === "ar" ? "Noto Sans Arabic" : "Inter";
  expect(localeTypography?.bodyFamily).toContain(expectedFamily);
  expect(localeTypography?.navigationFamily).toContain(expectedFamily);
  expect(localeTypography?.shellDirection).toBe(homeDirection(language));
  expect(localeTypography?.shellLanguage).toBe(language);
}

async function startLoaderAppearanceProbe(page: Page) {
  await page.evaluate(() => {
    const probe = window as typeof window & {
      __taskedinLoaderProbe?: {
        exitAnimationDurationMs: number | null;
        exitingAt: number | null;
        hiddenAt: number | null;
        phases: string[];
        scrollYByPhase: Array<{ phase: string; scrollY: number }>;
      };
      __taskedinLoaderObserver?: MutationObserver;
    };
    probe.__taskedinLoaderProbe = {
      exitAnimationDurationMs: null,
      exitingAt: null,
      hiddenAt: null,
      phases: [],
      scrollYByPhase: []
    };
    probe.__taskedinLoaderObserver?.disconnect();
    probe.__taskedinLoaderObserver = new MutationObserver((records) => {
      for (const record of records) {
        if (
          record.type === "attributes" &&
          record.target instanceof HTMLElement &&
          record.target.matches("[data-public-page-loader]")
        ) {
          const phase = record.target.dataset.loaderPhase;
          if (phase && probe.__taskedinLoaderProbe!.phases.at(-1) !== phase) {
            probe.__taskedinLoaderProbe!.phases.push(phase);
            probe.__taskedinLoaderProbe!.scrollYByPhase.push({ phase, scrollY: window.scrollY });
          }
          if (phase === "exiting") {
            probe.__taskedinLoaderProbe!.exitingAt ??= performance.now();
            const duration = Number.parseFloat(getComputedStyle(record.target).animationDuration);
            probe.__taskedinLoaderProbe!.exitAnimationDurationMs = Number.isFinite(duration)
              ? duration * 1_000
              : null;
          }
          if (phase === "hidden") {
            probe.__taskedinLoaderProbe!.hiddenAt = performance.now();
          }
        }
      }
    });
    probe.__taskedinLoaderObserver.observe(document.body, {
      attributeFilter: ["data-loader-phase"],
      attributes: true,
      childList: true,
      subtree: true
    });
  });
}

async function stopLoaderAppearanceProbe(page: Page) {
  return page.evaluate(() => {
    const probe = window as typeof window & {
      __taskedinLoaderProbe?: {
        exitAnimationDurationMs: number | null;
        exitingAt: number | null;
        hiddenAt: number | null;
        phases: string[];
        scrollYByPhase: Array<{ phase: string; scrollY: number }>;
      };
      __taskedinLoaderObserver?: MutationObserver;
    };
    probe.__taskedinLoaderObserver?.disconnect();
    return (
      probe.__taskedinLoaderProbe ?? {
        exitAnimationDurationMs: null,
        exitingAt: null,
        hiddenAt: null,
        phases: [],
        scrollYByPhase: []
      }
    );
  });
}

test("the initial Home stairs reveal server content before hydration and window load", async ({
  page
}) => {
  const home = homePath("en");
  let releaseBrandImage!: () => void;
  const brandImageGate = new Promise<void>((resolve) => {
    releaseBrandImage = resolve;
  });
  let delayedBrandImageRequests = 0;
  let delayedScripts = 0;

  await page.route("**/brand/taskedin-favicon.png", async (route) => {
    delayedBrandImageRequests += 1;
    await brandImageGate;
    await route.continue();
  });
  await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?.*)?$/, async (route) => {
    delayedScripts += 1;
    await brandImageGate;
    await route.continue();
  });

  await page.goto(home, { waitUntil: "commit" });

  try {
    const loader = page.locator("[data-public-page-loader]");
    await expect(loader).toHaveCount(1);
    await expect(page.locator(".home-hero").first()).toBeVisible();
    await expect(loader).toHaveAttribute("data-loader-initial", "true");
    await expect(loader).toBeHidden();
    await expect(loader).toHaveAttribute("data-loader-phase", "loading");
    const device = page.locator(".home-hero__device--browser").first();
    await expect(device).toHaveCSS("opacity", "1");
    await expect(page.locator(".home-hero__background-media")).toHaveCount(0);
    await expect(page.locator(".home-hero__grid-still").first()).toBeVisible();
    await expect(device.locator("img")).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-controller-ready", "true");
    expect(await page.evaluate(() => document.readyState)).not.toBe("complete");
    expect(delayedBrandImageRequests).toBeGreaterThan(0);
    expect(delayedScripts).toBeGreaterThan(0);

    releaseBrandImage();
    await page.waitForLoadState("load");

    await expect(loader).toHaveAttribute("data-loader-phase", "hidden");
    await expect(loader).not.toHaveAttribute("data-loader-initial", "true");
    await expect(loader).toBeHidden();
    await expect(device).toHaveCSS("opacity", "1");
  } finally {
    releaseBrandImage();
  }
});

test("internal Home to Onboarding to Pricing navigation keeps one document and truthful feedback", async ({
  context,
  page
}) => {
  const language = "en" as const;
  const home = homePath(language);
  const onboarding = onboardingPath(language);
  const pricing = pricingPath(language);

  const warmup = await context.newPage();
  await warmup.goto(onboarding, { waitUntil: "domcontentloaded" });
  await warmup.goto(pricing, { waitUntil: "domcontentloaded" });
  await warmup.close();

  let releaseOnboarding!: () => void;
  let delayedOnboardingRequests = 0;
  const onboardingGate = new Promise<void>((resolve) => {
    releaseOnboarding = resolve;
  });
  await page.route("**/*", async (route) => {
    if (isReactServerComponentRequest(route.request(), onboarding)) {
      delayedOnboardingRequests += 1;
      await onboardingGate;
    }
    await route.continue();
  });

  const documentUrls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") documentUrls.push(request.url());
  });

  await openPublicHome(page, language, 1_280, 900);
  expect(new URL(page.url()).pathname).toBe(home);
  await expect(visibleRouteLink(page, onboarding)).toBeVisible();
  await page.evaluate(() => window.scrollTo({ behavior: "auto", top: 1_200 }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  const loader = page.locator("[data-public-page-loader]");
  await expect(loader).toHaveCount(1);
  await expect(loader).toHaveAttribute("data-loader-phase", "hidden");
  await startLoaderAppearanceProbe(page);
  const onboardingClick = visibleRouteLink(page, onboarding).click();
  await expect(loader).toHaveAttribute("data-loader-phase", "loading", { timeout: 2_000 });
  await expect(loader).toBeVisible();
  await expect(loader.locator('[data-loader-stair="true"]')).toHaveCount(10);
  expect(delayedOnboardingRequests).toBeGreaterThan(0);
  releaseOnboarding();

  await expect(page.locator(".onboarding-section").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(loader).toHaveAttribute("data-loader-phase", "hidden", { timeout: 1_500 });
  await expect(loader).toBeHidden();
  const onboardingLoaderProbe = await stopLoaderAppearanceProbe(page);
  expect(onboardingLoaderProbe.phases).toEqual(["loading", "exiting", "hidden"]);
  expect(
    onboardingLoaderProbe.scrollYByPhase.find(({ phase }) => phase === "exiting")?.scrollY
  ).toBe(0);
  expect(onboardingLoaderProbe.exitAnimationDurationMs).toBeLessThanOrEqual(750);
  expect(onboardingLoaderProbe.exitingAt).not.toBeNull();
  expect(onboardingLoaderProbe.hiddenAt).not.toBeNull();
  expect(onboardingLoaderProbe.hiddenAt! - onboardingLoaderProbe.exitingAt!).toBeLessThanOrEqual(
    900
  );
  await onboardingClick;

  await startLoaderAppearanceProbe(page);
  await page.goBack({ waitUntil: "commit" });
  await expect(page.locator(".home-hero")).toBeVisible();
  expect((await stopLoaderAppearanceProbe(page)).phases).toEqual([]);

  await startLoaderAppearanceProbe(page);
  await page.goForward({ waitUntil: "commit" });
  await expect(page.locator(".onboarding-section").first()).toBeVisible();
  expect((await stopLoaderAppearanceProbe(page)).phases).toEqual([]);

  const pricingLink = visibleRouteLink(page, pricing);
  await expect(pricingLink).toBeVisible();
  await startLoaderAppearanceProbe(page);
  await pricingLink.click();
  await expect(page.locator(".pricing-page-section").first()).toBeVisible();
  await expect(loader).toHaveAttribute("data-loader-phase", "hidden", { timeout: 1_500 });
  const pricingLoaderProbe = await stopLoaderAppearanceProbe(page);
  expect(pricingLoaderProbe.phases).toEqual(["loading", "exiting", "hidden"]);
  expect(pricingLoaderProbe.scrollYByPhase.find(({ phase }) => phase === "exiting")?.scrollY).toBe(
    0
  );

  expect(documentUrls).toHaveLength(1);
});

test("internal navigation works without JavaScript and keeps loader markup hidden", async ({
  baseURL,
  browser
}) => {
  const home = homePath("en");
  const onboarding = onboardingPath("en");
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();

  try {
    const initialResponse = await page.goto(home, { waitUntil: "domcontentloaded" });
    expect(initialResponse?.ok()).toBe(true);
    const loader = page.locator("[data-public-page-loader]");
    await expect(loader).toHaveCount(1);
    await expect(loader).toHaveAttribute("data-loader-phase", "loading");
    await expect(loader).toBeHidden();

    const [navigationResponse] = await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded" }),
      visibleRouteLink(page, onboarding).click()
    ]);

    expect(navigationResponse?.ok()).toBe(true);
    expect(new URL(page.url()).pathname).toBe(onboarding);
    await expect(page.locator(".onboarding-section").first()).toBeVisible();
    await expect(page.locator("[data-public-page-loader]")).toHaveAttribute(
      "data-loader-phase",
      "loading"
    );
  } finally {
    await context.close();
  }
});

test("direct inner routes and client locale switches keep the canonical header typography", async ({
  page
}) => {
  const initialLanguage = defaultPublicHomeLanguage;
  const alternateLanguage = initialLanguage === "ar" ? "en" : "ar";

  for (const width of [390, 720, 1024, 1440, 1600]) {
    await page.setViewportSize({ height: 900, width });
    for (const pathname of [onboardingPath(initialLanguage), contactPath(initialLanguage)]) {
      const response = await page.goto(pathname, { waitUntil: "domcontentloaded" });
      expect(response?.ok()).toBe(true);
      await page.evaluate(async () => document.fonts.ready);
      await expect
        .poll(() => primaryNavigationTypography(page))
        .toMatchObject({ size: "14px", weight: "500" });
    }
  }

  await openPublicHome(page, initialLanguage, 1440, 900);
  await expect(page.locator(".home-hero__decorations")).toHaveAttribute(
    "data-hero-decoration-state",
    "running"
  );
  await expect(page.locator(".home-hero__sine-grid")).toHaveAttribute(
    "data-hero-sine-grid-state",
    "running"
  );
  await expect(page.locator(".home-hero__backdrop")).toHaveAttribute(
    "data-hero-sine-enhanced",
    "true"
  );

  await page.locator(".shell-header-tool--language .cms-link").click();
  await expect(page).toHaveURL(new RegExp(`${homePath(alternateLanguage).replace("/", "\\/")}$`));
  await expectActiveLocaleTypography(page, alternateLanguage);

  await page.locator(".shell-header-tool--language .cms-link").click();
  await expect(page).toHaveURL(new RegExp(`${homePath(initialLanguage).replace("/", "\\/")}$`));
  await expectActiveLocaleTypography(page, initialLanguage);
});
