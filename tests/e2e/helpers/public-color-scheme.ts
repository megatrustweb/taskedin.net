import { expect, type BrowserContext, type Page, type Response } from "@playwright/test";

import { aboutPath } from "./public-about";
import { blogsPath } from "./public-blogs";
import { contactPath } from "./public-contact";
import { faqsPath } from "./public-faqs";
import { featuresPath } from "./public-features";
import { expectNoHorizontalOverflow, homePath, type PublicHomeLanguage } from "./public-home";
import { onboardingPath } from "./public-onboarding";
import { policyPath } from "./public-policy";
import { pricingPath } from "./public-pricing";

export const PUBLIC_COLOR_SCHEME_COOKIE = "taskedin.public.color-scheme.v1";
export const ADMIN_COLOR_SCHEME_COOKIE = "taskedin.admin.color-scheme.v1";

export type PublicColorScheme = "dark" | "light" | "system";
export type PublicEffectiveColorScheme = Exclude<PublicColorScheme, "system">;

export const publicColorSchemeWidths = [390, 768, 1024, 1440, 1728] as const;

export const publicColorSchemeRouteCases = [
  {
    label: "Home",
    language: "ar",
    path: homePath("ar"),
    surface: { selector: ".home-blog__card", token: "--color-surface" },
    width: 390
  },
  {
    label: "About",
    language: "en",
    path: aboutPath("en"),
    surface: { selector: ".about-card--aboutPrinciples", token: "--color-surface-elevated" },
    width: 768
  },
  {
    label: "Features",
    language: "ar",
    path: featuresPath("ar"),
    surface: { selector: ".features-card", token: "--color-surface-elevated" },
    width: 1024
  },
  {
    label: "Pricing",
    language: "en",
    path: pricingPath("en"),
    surface: {
      selector: ".pricing-plan-card:not(.pricing-plan-card--popular)",
      token: "--color-surface-elevated"
    },
    width: 1440
  },
  {
    label: "Blogs",
    language: "ar",
    path: blogsPath("ar"),
    surface: { selector: ".blogs-index-card", token: "--color-surface-elevated" },
    width: 1728
  },
  {
    label: "Onboarding",
    language: "en",
    path: onboardingPath("en"),
    surface: { selector: ".onboarding-tutorial-card", token: "--color-surface-elevated" },
    width: 390
  },
  {
    label: "FAQs",
    language: "ar",
    path: faqsPath("ar"),
    surface: { selector: ".faqs-directory-item", token: "--color-surface-elevated" },
    width: 768
  },
  {
    label: "Contact",
    language: "en",
    path: contactPath("en"),
    surface: { selector: ".contact-form input", token: "--color-surface-default" },
    width: 1024
  },
  {
    label: "Policy",
    language: "ar",
    path: policyPath("ar", "privacy-policy"),
    surface: { selector: ".policy-toc", token: "--color-surface-elevated" },
    width: 1440
  },
  {
    label: "Not found",
    language: "en",
    path: "/en/theme-route-not-found",
    status: 404,
    surface: { selector: ".status-message", token: "--color-surface" },
    width: 1728
  }
] as const satisfies readonly {
  label: string;
  language: PublicHomeLanguage;
  path: string;
  status?: 404;
  surface: Readonly<{ selector: string; token: `--color-${string}` }>;
  width: (typeof publicColorSchemeWidths)[number];
}[];

export function publicBaseUrl() {
  return `http://localhost:${Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100)}`;
}

export const publicColorSchemeRoot = (page: Page) => page.locator("html");
export const publicColorSchemeTrigger = (page: Page) =>
  page.locator("[data-public-color-scheme-trigger]");
export const publicColorSchemeOption = (page: Page, preference: PublicColorScheme) =>
  page.locator(`[data-public-color-scheme-option="${preference}"]`);

export async function setPublicColorScheme(context: BrowserContext, preference: PublicColorScheme) {
  await context.addCookies([
    { name: PUBLIC_COLOR_SCHEME_COOKIE, url: publicBaseUrl(), value: preference }
  ]);
}

export async function suppressPublicPopup(page: Page, path: string) {
  const backendPort = Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100);
  const response = await page.request.get(
    `http://localhost:${backendPort}/api/v1/public/page-by-path?${new URLSearchParams({ path })}`
  );
  if (!response.ok()) return;
  type Campaign = { id: string; publicRevision: number };
  const payload = (await response.json()) as { popup?: Campaign | null; popups?: Campaign[] };
  const campaigns = payload.popups ?? (payload.popup ? [payload.popup] : []);
  if (!campaigns.length) return;
  // The public shell tries the next eligible campaign when the first has been dismissed.
  await page.addInitScript(
    (items) => {
      for (const { id, publicRevision } of items) {
        sessionStorage.setItem(`taskedin:popup:session:${id}:r${publicRevision}`, "1");
      }
    },
    campaigns.map(({ id, publicRevision }) => ({ id, publicRevision }))
  );
}

export async function openPublicColorSchemeMenu(page: Page) {
  // The trigger is visible in server HTML before the header can handle a click.
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true", {
    timeout: 15_000
  });
  await expect(
    page.locator('[data-public-page-loader]:not([data-loader-phase="hidden"])')
  ).toHaveCount(0);
  const trigger = publicColorSchemeTrigger(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menu = page.getByRole("menu", { name: /Appearance|المظهر/ });
  await expect(menu).toBeVisible();
  return menu;
}

export async function choosePublicColorScheme(
  page: Page,
  preference: PublicColorScheme,
  position?: Readonly<{ x: number; y: number }>
) {
  await openPublicColorSchemeMenu(page);
  const target = publicColorSchemeOption(page, preference);
  if (position) await target.click({ position });
  else await target.click();
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-color-scheme", preference);
  await expect(target).toHaveAttribute("aria-checked", "true");
  await expect
    .poll(
      async () =>
        (await page.context().cookies()).find(({ name }) => name === PUBLIC_COLOR_SCHEME_COOKIE)
          ?.value
    )
    .toBe(preference);
}

export async function expectEffectivePublicColorScheme(
  page: Page,
  expected: PublicEffectiveColorScheme
) {
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe(expected);
  const colors = await page.evaluate(() => ({
    body: getComputedStyle(document.body).backgroundColor,
    canvas: getComputedStyle(document.documentElement).getPropertyValue("--color-canvas").trim(),
    text: getComputedStyle(document.body).color
  }));
  expect(colors.canvas).not.toBe("");
  expect(colors.body).not.toBe("rgba(0, 0, 0, 0)");
  expect(colors.text).not.toBe(colors.body);
}

export async function expectPublicSchemeInServerHtml(
  response: Response | null,
  expected: PublicColorScheme
) {
  expect(response).not.toBeNull();
  const markup = await response!.text();
  const htmlTag = markup.match(/<html\b[^>]*>/i)?.[0] ?? "";
  expect(htmlTag).toContain(`data-public-color-scheme="${expected}"`);
  expect(markup.indexOf(htmlTag)).toBeLessThan(markup.search(/<body\b/i));
}

export async function publicColorSchemeAnimations(page: Page) {
  return page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      if (!(animation instanceof CSSAnimation) || !(animation.effect instanceof KeyframeEffect)) {
        return [];
      }
      return [
        {
          name: animation.animationName,
          pseudoElement: animation.effect.pseudoElement
        }
      ];
    })
  );
}

export async function expectPublicColorSchemeMenuInsideViewport(page: Page) {
  const menu = await openPublicColorSchemeMenu(page);
  const geometry = await menu.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      viewportHeight: window.innerHeight,
      viewportWidth: window.innerWidth
    };
  });
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewportHeight);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

export async function firstDetailPath(page: Page, collectionPath: string, selector: string) {
  await suppressPublicPopup(page, collectionPath);
  const response = await page.goto(collectionPath, { waitUntil: "domcontentloaded" });
  expect(response?.ok(), collectionPath).toBe(true);
  const href = await page.locator(selector).first().getAttribute("href");
  expect(href, `${collectionPath} has no detail destination`).toMatch(/^\//);
  return href!;
}

export async function expectPublicRoutePainted(
  page: Page,
  route: Readonly<{
    language?: PublicHomeLanguage;
    path: string;
    status?: 404;
    surface?: Readonly<{ selector: string; token: `--color-${string}` }>;
    width: number;
  }>
) {
  await page.setViewportSize({ height: 900, width: route.width });
  await suppressPublicPopup(page, route.path);
  const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
  expect(response, route.path).not.toBeNull();
  expect(response!.status(), route.path).toBe(route.status ?? 200);
  await expect(publicColorSchemeRoot(page)).toHaveAttribute("data-public-color-scheme", "dark");
  await expectEffectivePublicColorScheme(page, "dark");
  if (route.language) {
    await expect(publicColorSchemeRoot(page)).toHaveAttribute("lang", route.language);
    await expect(publicColorSchemeRoot(page)).toHaveAttribute(
      "dir",
      route.language === "ar" ? "rtl" : "ltr"
    );
  }
  await expect(page.locator("body")).not.toBeEmpty();
  if (route.surface) {
    const target = page.locator(route.surface.selector).first();
    await expect(target, `${route.path} is missing ${route.surface.selector}`).not.toHaveCount(0);
    const expectedColor = await page.evaluate((token) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.documentElement.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return expected;
    }, route.surface.token);
    // Route stylesheets can finish after DOMContentLoaded.
    await expect(target, `${route.path} ${route.surface.selector}`).toHaveCSS(
      "background-color",
      expectedColor
    );
  }
  await expectNoHorizontalOverflow(page);
}
