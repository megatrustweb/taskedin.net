import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page
} from "@playwright/test";

import {
  createCustomCodeFixture,
  customCodeSource,
  type CustomCodeFixture
} from "./helpers/custom-code-block";

const languages = ["ar", "en"] as const;
const widths = [390, 768, 1024, 1440, 1728] as const;

let apiRequest: APIRequestContext;
let fixture: CustomCodeFixture;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
});

test.beforeEach(async ({}, testInfo) => {
  fixture = await createCustomCodeFixture(
    apiRequest,
    `accessibility-${testInfo.project.name}-${testInfo.title}`
  );
  await fixture.updateSection(accessibleSource());
  await fixture.publish();
});

test.afterEach(async () => {
  await fixture?.cleanup();
});

test.afterAll(async () => {
  await apiRequest?.dispose();
});

test("keeps contained bilingual content viewport-safe across the approved widths", async ({
  page
}) => {
  await fixture.updateSection(accessibleSource());

  for (const language of languages) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await openCustomCodePage(page, language);

      const section = page.locator("[data-custom-code-section]");
      const sectionBox = await section.boundingBox();
      expect(sectionBox).not.toBeNull();
      expect(sectionBox!.x).toBeGreaterThanOrEqual(-1);
      expect(sectionBox!.x + sectionBox!.width).toBeLessThanOrEqual(width + 1);
      if (width === 1728) {
        expect(sectionBox!.width).toBeCloseTo(1440, 0);
        expect(sectionBox!.x).toBeCloseTo(144, 0);
      }

      await expectFrameSemantics(page, language);
      await expectNoOverflow(page);
    }
  }
});

test("supports full-bleed layout and 200% reflow", async ({ browser, page }) => {
  const fullBleed = accessibleSource();
  fullBleed.config.frame.layout = "full_bleed";
  await fixture.updateSection(fullBleed);

  for (const language of languages) {
    for (const width of [390, 1728] as const) {
      await page.setViewportSize({ width, height: 900 });
      await openCustomCodePage(page, language);
      const box = await page.locator("[data-custom-code-section]").boundingBox();
      expect(box?.x ?? -1).toBeCloseTo(0, 0);
      expect(box?.width ?? 0).toBeCloseTo(width, 0);
      await expectNoOverflow(page);
    }
  }

  const zoomContext = await browser.newContext({
    baseURL: `http://localhost:${Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100)}`,
    deviceScaleFactor: 2,
    viewport: { height: 450, width: 640 }
  });
  const zoomPage = await zoomContext.newPage();
  try {
    await openCustomCodePage(zoomPage, "en");
    await expectNoOverflow(zoomPage);
    await expectFrameSemantics(zoomPage, "en");
  } finally {
    await zoomContext.close();
  }
});

test("honors the configured minimum iframe height", async ({ page }) => {
  const minimum = accessibleSource();
  minimum.config.frame = {
    layout: "contained",
    minHeight: 320,
    fallbackHeight: 320,
    maxHeight: 1200
  };
  await fixture.updateSection(minimum);
  await page.setViewportSize({ width: 1024, height: 900 });
  await openCustomCodePage(page, "en");
  await expect(frameElement(page, "en")).toHaveCSS("height", "320px");
  await expect(frameElement(page, "en")).toHaveCSS("min-height", "320px");
  await expect(frameElement(page, "en")).toHaveCSS("max-height", "1200px");
});

test("clamps the maximum height and preserves keyboard and reduced-motion behavior", async ({
  page
}) => {
  const tall = accessibleSource();
  tall.contentEn.html = semanticHtml("en", '<div aria-hidden="true" style="height:5000px"></div>');
  tall.config.frame.maxHeight = 1200;
  await fixture.updateSection(tall);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCustomCodePage(page, "en");
  await expect(frameElement(page, "en")).toHaveCSS("height", "1200px");

  const frame = frameLocator(page, "en");
  await frame.getByRole("button", { name: "Activate custom content" }).focus();
  await expect(frame.getByRole("button", { name: "Activate custom content" })).toBeFocused();
  await frame.getByRole("button", { name: "Activate custom content" }).press("Enter");
  await expect(frame.locator("#keyboard-status")).toHaveText("Activated");
  expect(
    await frame
      .locator(".motion-sample")
      .evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)
  ).toBe(true);
  expect(
    await frame
      .locator(".motion-sample")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).animationDuration) || 0)
  ).toBeLessThanOrEqual(0.01);
});

test("is axe-clean in the parent and exposes localized iframe semantics", async ({ page }) => {
  await fixture.updateSection(accessibleSource());

  for (const language of languages) {
    await page.setViewportSize({ width: 1024, height: 900 });
    await openCustomCodePage(page, language);
    await expectFrameSemantics(page, language);

    const result = await new AxeBuilder({ page })
      .include("[data-custom-code-section]")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      result.violations.filter(
        (violation) => violation.impact === "serious" || violation.impact === "critical"
      )
    ).toEqual([]);
  }
});

test("renders HTML and CSS at fallback height with scrolling when JavaScript is disabled", async ({
  browser
}) => {
  const source = accessibleSource();
  source.contentEn.html = semanticHtml(
    "en",
    '<div aria-hidden="true" style="height:1000px"></div>'
  );
  await fixture.updateSection(source);

  const context = await browser.newContext({
    baseURL: `http://localhost:${Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100)}`,
    javaScriptEnabled: false,
    viewport: { height: 900, width: 1024 }
  });
  const page = await context.newPage();
  try {
    await openCustomCodePage(page, "en", false);
    const iframe = frameElement(page, "en");
    await expect(iframe).toHaveCSS("height", "480px");
    await expect(iframe).toHaveAttribute("scrolling", "auto");
    await expect(frameLocator(page, "en").getByRole("heading", { level: 1 })).toBeVisible();
    await expect(frameLocator(page, "en").locator("#keyboard-status")).toHaveText("Ready");
    const dimensions = await frameLocator(page, "en")
      .locator("body")
      .evaluate((body) => ({
        clientHeight: body.ownerDocument.documentElement.clientHeight,
        scrollHeight: body.ownerDocument.documentElement.scrollHeight
      }));
    expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  } finally {
    await context.close();
  }
});

function accessibleSource() {
  const source = customCodeSource(`${fixture?.namespace ?? "accessibility"}-semantic`);
  source.contentAr.html = semanticHtml("ar");
  source.contentEn.html = semanticHtml("en");
  source.config.css = [
    "body{overflow-wrap:anywhere}",
    ".accessible-card{padding:24px;background:rgb(248,250,252);color:rgb(31,41,55)}",
    ".accessible-card button{min-width:44px;min-height:44px}",
    ".motion-sample{animation:custom-code-pulse 1s linear infinite}",
    "@keyframes custom-code-pulse{50%{opacity:.75}}",
    "@media (prefers-reduced-motion:reduce){.motion-sample{animation-duration:.001ms!important;animation-iteration-count:1!important}}"
  ].join("");
  source.config.javascript = [
    'const button=document.getElementById("keyboard-target");',
    'const status=document.getElementById("keyboard-status");',
    'button.addEventListener("click",()=>{status.textContent=button.dataset.language==="ar"?"تم التفعيل":"Activated"});'
  ].join("");
  return source;
}

function semanticHtml(language: "ar" | "en", suffix = "") {
  const arabic = language === "ar";
  return [
    `<main class="accessible-card" data-language="${language}">`,
    `<h1>${arabic ? "محتوى مخصص متاح" : "Accessible custom content"}</h1>`,
    `<p class="motion-sample">${arabic ? "محتوى دلالي متجاوب" : "Responsive semantic content"}</p>`,
    `<button id="keyboard-target" data-language="${language}" type="button">${arabic ? "تفعيل المحتوى المخصص" : "Activate custom content"}</button>`,
    `<p id="keyboard-status" aria-live="polite">${arabic ? "جاهز" : "Ready"}</p>`,
    suffix,
    "</main>"
  ].join("");
}

async function openCustomCodePage(page: Page, language: "ar" | "en", waitForHeartbeat = true) {
  const response = await page.goto(fixture.path[language], { waitUntil: "load" });
  expect(response?.ok()).toBe(true);
  await expect(frameElement(page, language)).toBeVisible();
  await expect(frameLocator(page, language).getByRole("heading", { level: 1 })).toBeVisible();
  if (waitForHeartbeat) {
    await expect(frameLocator(page, language).locator("html")).toHaveAttribute("lang", language);
  }
}

async function expectFrameSemantics(page: Page, language: "ar" | "en") {
  const title =
    language === "ar" ? fixture.source.contentAr.frameTitle : fixture.source.contentEn.frameTitle;
  await expect(frameElement(page, language)).toHaveAttribute("title", title);
  await expect(frameLocator(page, language).locator("html")).toHaveAttribute("lang", language);
  await expect(frameLocator(page, language).locator("html")).toHaveAttribute(
    "dir",
    language === "ar" ? "rtl" : "ltr"
  );
  await expect(frameLocator(page, language).getByRole("main")).toBeVisible();
  await expect(frameLocator(page, language).getByRole("heading", { level: 1 })).toBeVisible();
}

async function expectNoOverflow(page: Page) {
  const parentOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(parentOverflow).toBeLessThanOrEqual(1);

  const overflow = await page
    .frameLocator("[data-custom-code-section] iframe")
    .locator("html")
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

function frameElement(page: Page, language: "ar" | "en") {
  const title =
    language === "ar" ? fixture.source.contentAr.frameTitle : fixture.source.contentEn.frameTitle;
  return page.locator(`iframe[title=${JSON.stringify(title)}]`);
}

function frameLocator(page: Page, language: "ar" | "en") {
  const title =
    language === "ar" ? fixture.source.contentAr.frameTitle : fixture.source.contentEn.frameTitle;
  return page.frameLocator(`iframe[title=${JSON.stringify(title)}]`);
}
