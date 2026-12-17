import { expect, test } from "@playwright/test";

import {
  featureDetailPath,
  hasLocalizedFeatureRoutes,
  publicFeatureDetailLanguages,
  publicFeatureDetailSlugs
} from "./helpers/public-feature-detail";
import { homePath, openPublicHome } from "./helpers/public-home";

const menuExpectations = {
  ar: {
    label: "المميزات",
    titles: [
      "إدارة المهام والمشاريع",
      "قوائم التحقق والعمل المتكرر",
      "الأهداف والمسؤوليات",
      "الاجتماعات والقرارات",
      "التعليقات والملفات وتحديثات النشاط",
      "مساحات العمل المخصصة",
      "تخطيط أعباء العمل والطاقة الاستيعابية",
      "تتبع الوقت",
      "لوحات المتابعة والتقارير التفصيلية",
      "أداء الفريق",
      "الأدوار والصلاحيات",
      "تجربة ثنائية اللغة مصممة للعربية أولاً"
    ]
  },
  en: {
    label: "Features",
    titles: [
      "Task & Project Management",
      "Checklists & Recurring Work",
      "Goals & Responsibilities",
      "Meetings & Decisions",
      "Comments, Files & Activity Updates",
      "Custom Workspaces",
      "Workload & Capacity Planning",
      "Time Tracking",
      "Dashboards & Detailed Reports",
      "Team Performance",
      "Roles & Permissions",
      "Arabic-First Bilingual Experience"
    ]
  }
} as const;

for (const language of publicFeatureDetailLanguages) {
  const expectation = menuExpectations[language];
  test(`${language} desktop Features mega menu exposes twelve ordered links and restores focus on Escape`, async ({
    page
  }) => {
    await openPublicHome(page, language, 1440);
    const localized = await hasLocalizedFeatureRoutes(page);
    const item = page
      .locator(".shell-nav--responsive .shell-nav-item--group")
      .filter({ has: page.getByRole("link", { exact: true, name: expectation.label }) })
      .first();
    const trigger = item.getByRole("link", { exact: true, name: expectation.label });
    const panel = item.locator(".shell-submenu--megaMenu");
    await trigger.hover();
    await expect(panel).toHaveAttribute("aria-hidden", "false");
    const links = panel.locator(".shell-mega-grid > li:not(.shell-nav-item--overview) > a");
    await expect(links.locator(".shell-navigation-icon")).toHaveCount(12);
    expect(
      await links.evaluateAll((items) => new Set(items.map((item) => item.clientHeight)).size)
    ).toBe(1);
    await expect(links.first().locator(".shell-nav-label")).toHaveCSS("text-overflow", "ellipsis");
    expect((await links.allTextContents()).map((label) => label.trim())).toEqual([
      ...expectation.titles
    ]);
    expect(
      await links.evaluateAll((anchors) =>
        anchors.map((anchor) => decodeURI(anchor.getAttribute("href")!))
      )
    ).toEqual(publicFeatureDetailSlugs.map((slug) => featureDetailPath(language, slug, localized)));
    await trigger.focus();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("aria-hidden", "true");
    await expect(trigger).toBeFocused();
  });

  test(`${language} mobile Features disclosure exposes the same twelve canonical destinations`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390);
    const localized = await hasLocalizedFeatureRoutes(page);
    await page.locator(".shell-menu-button").click();
    const heading = page
      .locator(".shell-mobile-group-heading")
      .filter({ hasText: expectation.label })
      .first();
    const disclosure = heading.locator("button");
    const panel = page.locator(`#${await disclosure.getAttribute("aria-controls")}`);
    await disclosure.click();
    const overview = panel.locator(".shell-nav-item--overview > a");
    const links = panel.locator(".shell-mega-grid > li:not(.shell-nav-item--overview) > a");
    await expect(links.locator(".shell-navigation-icon")).toHaveCount(12);
    await expect(overview).toBeVisible();
    expect(decodeURI((await overview.getAttribute("href"))!)).toBe(
      `${homePath(language).replace(/\/$/, "")}/${localized && language === "ar" ? "المميزات" : "features"}`
    );
    expect((await links.allTextContents()).map((label) => label.trim())).toEqual([
      ...expectation.titles
    ]);
    expect(
      await links.evaluateAll((anchors) =>
        anchors.map((anchor) => decodeURI(anchor.getAttribute("href")!))
      )
    ).toEqual(publicFeatureDetailSlugs.map((slug) => featureDetailPath(language, slug, localized)));
  });
}

test("mobile header actions close the drawer and restore focus when the current page stays open", async ({
  page
}) => {
  await openPublicHome(page, "en", 390);
  const menuButton = page.locator(".shell-menu-button");
  const drawer = page.locator(".shell-navigation-surface");
  await menuButton.click();
  const action = drawer.locator(".shell-mobile-actions a").first();
  await expect(action).toBeVisible();

  await action.evaluate((element) => {
    element.addEventListener("click", (event) => event.preventDefault(), { once: true });
    (element as HTMLElement).click();
  });

  await expect(drawer).toHaveAttribute("data-open", "false");
  await expect(menuButton).toBeFocused();
});

test("responsive navigation restores focus to a visible control across its 840px mode switch", async ({
  page
}) => {
  await openPublicHome(page, "en", 1024);
  const item = page
    .locator(".shell-nav--responsive .shell-nav-item--group")
    .filter({ has: page.getByRole("link", { exact: true, name: "Features" }) })
    .first();
  const headingLink = item.getByRole("link", { exact: true, name: "Features" });
  await headingLink.focus();
  await expect(item.locator(".shell-submenu--megaMenu")).toHaveAttribute("aria-hidden", "false");
  await item.locator(".shell-mega-featured a").focus();

  await page.setViewportSize({ height: 900, width: 390 });
  const menuButton = page.locator(".shell-menu-button");
  await expect(menuButton).toBeFocused();

  await menuButton.click();
  const disclosure = item.locator(":scope > .shell-navigation-group-heading > button");
  await disclosure.click();
  const nestedLeaf = item.locator(".shell-mega-grid > li:not(.shell-nav-item--overview)").first();
  await nestedLeaf.evaluate((leaf) => {
    const parent = leaf.parentElement;
    if (!parent) throw new Error("Navigation leaf has no parent");
    const nestedGroup = document.createElement("li");
    nestedGroup.className =
      "shell-nav-item shell-mobile-nav-item shell-nav-item--group shell-mobile-nav-item--group";
    nestedGroup.dataset.open = "true";
    const heading = document.createElement("div");
    heading.className = "shell-navigation-group-heading shell-mobile-group-heading";
    const nestedTrigger = document.createElement("button");
    nestedTrigger.className = "shell-group-trigger shell-mobile-group-trigger";
    nestedTrigger.textContent = "Nested reports";
    nestedTrigger.type = "button";
    heading.append(nestedTrigger);
    const nestedPanel = document.createElement("div");
    nestedPanel.className = "shell-submenu shell-submenu--default";
    nestedPanel.setAttribute("aria-hidden", "false");
    parent.insertBefore(nestedGroup, leaf);
    nestedPanel.append(leaf);
    nestedGroup.append(heading, nestedPanel);
  });
  await nestedLeaf.getByRole("link").focus();

  await page.setViewportSize({ height: 900, width: 1024 });
  await expect(headingLink).toBeFocused();
  await expect(page.locator(".shell-navigation-surface")).not.toHaveAttribute("role", "dialog");
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

for (const language of publicFeatureDetailLanguages) {
  for (const width of [840, 1024, 1200] as const) {
    test(`${language} header navigation remains collision-free at ${width}px`, async ({ page }) => {
      await openPublicHome(page, language, width);

      const overlap = await page.locator(".shell-header-row").evaluate((row) => {
        const brand = row.querySelector<HTMLElement>(".shell-brand")?.getBoundingClientRect();
        const navigation = row
          .querySelector<HTMLElement>(".shell-navigation-surface")
          ?.getBoundingClientRect();
        const tools = row.querySelector<HTMLElement>(".shell-header-end")?.getBoundingClientRect();
        if (!brand || !navigation || !tools) throw new Error("Header geometry is unavailable");
        const intersection = (left: DOMRect, right: DOMRect) =>
          Math.max(0, Math.min(left.right, right.right) - Math.max(left.left, right.left));
        return {
          brandNavigation: intersection(brand, navigation),
          navigationTools: intersection(navigation, tools)
        };
      });

      expect(overlap.brandNavigation).toBeLessThanOrEqual(0.5);
      expect(overlap.navigationTools).toBeLessThanOrEqual(0.5);
    });
  }
}

for (const language of publicFeatureDetailLanguages) {
  test(`${language} navigation remains operable without JavaScript`, async ({
    baseURL,
    browser
  }) => {
    for (const width of [390, 1024] as const) {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled: false,
        viewport: { height: 900, width }
      });
      const page = await context.newPage();
      try {
        const response = await page.goto(homePath(language), { waitUntil: "domcontentloaded" });
        expect(response?.ok()).toBe(true);
        const item = page
          .locator(".shell-nav--responsive .shell-nav-item--group")
          .filter({
            has: page.getByRole("link", { exact: true, name: menuExpectations[language].label })
          })
          .first();
        if (width < 840) {
          await page.locator(".shell-menu-button").focus();
        } else {
          await item
            .getByRole("link", { exact: true, name: menuExpectations[language].label })
            .focus();
        }

        await expect(item.locator(".shell-submenu--megaMenu")).toBeVisible();
        await expect(
          item.locator(".shell-mega-grid > li:not(.shell-nav-item--overview) > a")
        ).toHaveCount(12);
        await expect(
          item.locator(
            width < 840
              ? ".shell-mega-grid > .shell-nav-item--overview > a"
              : ".shell-mega-featured > a"
          )
        ).toBeVisible();
      } finally {
        await context.close();
      }
    }
  });
}

const redirectMappings = [
  ["business-management", "project-task-management"],
  ["custom-interface", "custom-workspaces"],
  ["data-safety-documentation", "roles-permissions"],
  ["self-hosting", "roles-permissions"],
  ["task-execution-tracking", "project-task-management"],
  ["meeting-minutes", "meetings-decisions"],
  ["smart-dashboards", "detailed-reports"],
  ["knowledge-base", "comments-files-updates"],
  ["approvals", "goals-responsibilities"]
] as const;

test("all retired locale route forms permanently redirect to their canonical destination", async ({
  page
}) => {
  for (const localePrefix of ["", "/ar", "/en"] as const) {
    for (const [source, target] of redirectMappings) {
      const sourcePath = `${localePrefix}/features/${source}`;
      const response = await page.request.get(sourcePath, {
        maxRedirects: 0
      });
      expect(response.status(), sourcePath).toBe(301);
      expect(new URL(response.headers().location!, response.url()).pathname).toBe(
        `${localePrefix}/features/${target}`
      );
    }
  }
});
