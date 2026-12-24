import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Page
} from "@playwright/test";
import { test } from "./helpers/admin-test";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminArchetypeRoutes,
  adminAuthRoutes,
  adminLabel,
  adminLocales,
  adminRouteWidths,
  adminStructuralWidths,
  expectAdminDocument,
  expectLocalizedAdminRoute,
  expectNoDocumentOverflow,
  firstRouteHref,
  firstRowActionHrefs,
  setAdminLocale,
  staticProtectedAdminRoutes,
  switchAdminLocaleWithKeyboard,
  type AdminLocalizationRoute
} from "./helpers/admin-localization";
import { createPopupCampaignFixture, deletePopupCampaign } from "./helpers/popup-campaign";

let popupRequest: APIRequestContext | undefined;
let ownedPopupId: string | undefined;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  popupRequest = await playwrightRequest.newContext();
  const fixture = await createPopupCampaignFixture(popupRequest, {
    activate: false,
    label: `admin-localization-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    targetPurpose: "ABOUT"
  });
  ownedPopupId = fixture.campaign.id;
});

test.afterAll(async () => {
  try {
    if (popupRequest && ownedPopupId) await deletePopupCampaign(popupRequest, ownedPopupId);
  } finally {
    await popupRequest?.dispose();
  }
});

async function openLocalizedRoute(page: Page, route: AdminLocalizationRoute, locale: "ar" | "en") {
  await page.goto(`${adminBaseUrl()}${route.path}`);
  await expectLocalizedAdminRoute(page, route, locale);
}

async function popupActionRoutes(page: Page) {
  const [popupEditor, popupPreview] = await firstRowActionHrefs(page, "/popups", [
    /^\/popups\/[0-9a-f-]{20,}$/i,
    /^\/popups\/[0-9a-f-]{20,}\/preview$/i
  ]);
  if (!popupEditor || !popupPreview)
    throw new Error("The seeded campaign needs both edit and preview links.");
  expect(popupPreview).toBe(popupEditor + "/preview");
  return { popupEditor, popupPreview };
}

async function discoverSeededRoutes(page: Page): Promise<AdminLocalizationRoute[]> {
  const candidates = [
    {
      source: "/pages",
      pattern: /^\/pages\/[0-9a-f-]{20,}$/i,
      landmarkKey: "pageBuilder.composition.title" as const,
      landmark: "text" as const
    },
    {
      source: "/pages/templates",
      pattern: /^\/pages\/templates\/[0-9a-f-]{20,}$/i,
      landmarkKey: "pageBuilder.templates.composition.title" as const,
      landmark: "text" as const
    },
    {
      source: "/pages/blocks",
      pattern: /^\/pages\/blocks\/[0-9a-f-]{20,}$/i,
      landmarkKey: "pageBuilder.blocks.defaults.title" as const,
      landmark: "text" as const
    },
    {
      source: "/forms/requests",
      pattern: /^\/forms\/requests\/[0-9a-f-]{20,}$/i,
      landmarkKey: "forms.requestDetail.title" as const
    },
    {
      source: "/blogs",
      pattern: /^\/blogs\/[0-9a-f-]{20,}$/i,
      landmarkKey: "content.editorial.blogSettings" as const
    },
    {
      source: "/pricing/plans",
      pattern: /^\/pricing\/plans\/[0-9a-f-]{20,}$/i,
      landmarkKey: "pricing.plans.editor.edit" as const
    },
    {
      source: "/pricing/quote-requests",
      pattern: /^\/pricing\/quote-requests\/[0-9a-f-]{20,}$/i,
      landmarkKey: "quotes.details" as const
    },
    {
      source: "/administration/staff",
      pattern: /^\/administration\/staff\/[0-9a-f-]{20,}$/i,
      landmarkKey: "administration.staff.title" as const
    }
  ];
  const routes: AdminLocalizationRoute[] = [];
  for (const [index, candidate] of candidates.entries()) {
    const path = await firstRouteHref(
      page,
      candidate.source,
      candidate.pattern,
      index < 3 ? 15_000 : 3_000
    );
    if (path) {
      routes.push({
        path,
        landmarkKey: candidate.landmarkKey,
        landmark: candidate.landmark,
        timeout: 30_000
      });
    }
  }
  const { popupEditor, popupPreview } = await popupActionRoutes(page);
  routes.push(
    {
      path: popupEditor,
      landmarkKey: "popups.editor.back",
      landmark: "link",
      landmarkScope: "editor-header",
      timeout: 30_000
    },
    {
      path: popupPreview,
      landmarkKey: "popups.preview.back",
      landmark: "text",
      timeout: 30_000
    }
  );
  return routes;
}

test("auth routes render server-first locale and fit compact and desktop widths", async ({
  page
}) => {
  test.setTimeout(180_000);
  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminRouteWidths) {
      await page.setViewportSize({ height: 900, width });
      for (const route of adminAuthRoutes) {
        await page.goto(`${adminBaseUrl()}${route.path}`);
        await expectAdminDocument(page, locale);
        await expect(
          page.getByRole("heading", {
            name: adminLabel(route.landmarkKey, locale),
            exact: true
          })
        ).toBeVisible();
        await expectNoDocumentOverflow(page);
      }
    }
  }
});

test("every static protected route renders its localized landmark without overflow", async ({
  page
}) => {
  test.setTimeout(720_000);
  await loginAsSeededAdmin(page);

  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminRouteWidths) {
      await page.setViewportSize({ height: 900, width });
      for (const route of staticProtectedAdminRoutes) {
        await openLocalizedRoute(page, route, locale);
        if (route.path === "/pricing/modules") {
          const create = page.getByRole("button", {
            name: adminLabel("pricing.modules.actions.new", locale),
            exact: true
          });
          await create.click();
          const dialog = page.getByRole("dialog", {
            name: adminLabel("pricing.modules.editor.create", locale)
          });
          await expect(dialog).toBeVisible();
          await expect(
            dialog.getByRole("combobox", {
              name: adminLabel("pricing.modules.link", locale)
            })
          ).toBeVisible();
          await expect(page).toHaveURL(`${adminBaseUrl()}/pricing/modules`);
          await expectNoDocumentOverflow(page);
          await page.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
          await expect(create).toBeFocused();
        }
      }
    }
  }
});

test("seeded record routes preserve localized UI around independently authored records", async ({
  page
}) => {
  test.setTimeout(300_000);
  await loginAsSeededAdmin(page);
  const routes = await discoverSeededRoutes(page);
  expect(routes.length).toBeGreaterThanOrEqual(3);

  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminRouteWidths) {
      await page.setViewportSize({ height: 900, width });
      for (const route of routes) {
        await openLocalizedRoute(page, route, locale);
      }
    }
  }
});

test("FAQ and onboarding managers open only inside the localized Page Blocks", async ({ page }) => {
  await loginAsSeededAdmin(page);
  const response = await page.request.get(`${adminBaseUrl()}/api/v1/cms/pages/options`);
  expect(response.ok()).toBe(true);
  const pages = (await response.json()) as Array<{ id: string; purpose: string }>;
  const blocks = [
    {
      purpose: "FAQ",
      preset: "faqsDirectory",
      records: "content.collections.faqs.title",
      categories: "content.collections.faqCategories.title"
    },
    {
      purpose: "ONBOARDING",
      preset: "onboardingLibrary",
      records: "content.collections.onboardingVideos.title",
      categories: "content.collections.onboardingCategories.title"
    }
  ] as const;

  for (const [index, locale] of adminLocales.entries()) {
    await setAdminLocale(page, locale);
    await page.setViewportSize({ height: 900, width: adminRouteWidths[index]! });
    for (const block of blocks) {
      const pageId = pages.find((candidate) => candidate.purpose === block.purpose)?.id;
      expect(pageId).toBeTruthy();
      await page.goto(`${adminBaseUrl()}/pages/${pageId}`);
      await page.locator(".visual-section-row__main").filter({ hasText: block.preset }).click();
      for (const title of [block.records, block.categories]) {
        const name = adminLabel(title, locale);
        const trigger = page.getByRole("button", { name, exact: true });
        await trigger.click();
        const dialog = page.getByRole("dialog", { name, exact: true });
        await expect(dialog.getByRole("table", { name })).toBeVisible();
        await dialog.getByRole("searchbox").fill("unlikely-collection-search");
        await expect(
          dialog.getByText(adminLabel("content.collection.noResults", locale))
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        await expectNoDocumentOverflow(page);
      }
    }
  }
});

test("structural archetypes reflow at every supported Admin width", async ({ page }) => {
  test.setTimeout(300_000);
  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const width of adminStructuralWidths) {
      await page.setViewportSize({ height: 900, width });
      await page.goto(`${adminBaseUrl()}/login`);
      await expectAdminDocument(page, locale);
      await expectNoDocumentOverflow(page);
    }
  }

  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);
  const pageEditor = await firstRouteHref(page, "/pages", /^\/pages\/[0-9a-f-]{20,}$/i);
  expect(pageEditor).not.toBeNull();
  const { popupPreview } = await popupActionRoutes(page);
  const routes = [
    adminArchetypeRoutes.dashboard,
    adminArchetypeRoutes.table,
    adminArchetypeRoutes.longForm,
    adminArchetypeRoutes.odoo,
    adminArchetypeRoutes.odooSettings,
    adminArchetypeRoutes.media,
    adminArchetypeRoutes.popupEditor,
    pageEditor!,
    popupPreview
  ];

  for (const locale of adminLocales) {
    await setAdminLocale(page, locale);
    for (const path of routes) {
      await page.goto(`${adminBaseUrl()}${path}`);
      await expectAdminDocument(page, locale);
      for (const width of adminStructuralWidths) {
        await page.setViewportSize({ height: 900, width });
        await expectNoDocumentOverflow(page);
      }
    }

    await page.goto(`${adminBaseUrl()}${pageEditor}`);
    const openBlocks = page.getByRole("button", {
      name: adminLabel("pageBuilder.actions.openBlocksLibrary", locale)
    });
    await expect(openBlocks).toBeVisible({ timeout: 30_000 });
    for (const width of adminStructuralWidths) {
      await page.setViewportSize({ height: 900, width });
      await openBlocks.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoDocumentOverflow(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
});

test("keyboard locale switching preserves the exact protected route and query", async ({
  page
}) => {
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages?status=DRAFT&view=table`);
  await expectAdminDocument(page, "en");
  const before = new URL(page.url());

  await switchAdminLocaleWithKeyboard(page, "ar");
  const afterArabic = new URL(page.url());
  expect(`${afterArabic.pathname}${afterArabic.search}`).toBe(`${before.pathname}${before.search}`);

  await switchAdminLocaleWithKeyboard(page, "en");
  const afterEnglish = new URL(page.url());
  expect(`${afterEnglish.pathname}${afterEnglish.search}`).toBe(
    `${before.pathname}${before.search}`
  );
});

test("review regression: locale switching preserves dirty settings and Blog drafts", async ({
  page
}) => {
  test.setTimeout(240_000);
  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);

  const requestCounts = new Map<string, number>();
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (
      pathname.endsWith("/settings/site") ||
      pathname.endsWith("/settings/branding") ||
      /^\/api\/v1\/cms\/pages\/blogs\/[^/]+\/settings$/.test(pathname)
    ) {
      requestCounts.set(pathname, (requestCounts.get(pathname) ?? 0) + 1);
    }
  });

  await page.goto(`${adminBaseUrl()}/settings/site`);
  const siteUrl = page.getByLabel(adminLabel("settings.site.siteUrl", "en"));
  await expect(siteUrl).toBeVisible();
  await siteUrl.fill("https://draft-site.example.test");
  const siteRequests = requestCounts.get("/api/v1/settings/site") ?? 0;
  await switchAdminLocaleWithKeyboard(page, "ar");
  await page.waitForTimeout(500);
  await expect(page.getByLabel(adminLabel("settings.site.siteUrl", "ar"))).toHaveValue(
    "https://draft-site.example.test"
  );
  expect(requestCounts.get("/api/v1/settings/site") ?? 0).toBe(siteRequests);

  await page.goto(`${adminBaseUrl()}/settings/branding`);
  const brandSlug = page.getByLabel(adminLabel("settings.branding.brandSlug", "ar"));
  await expect(brandSlug).toBeVisible();
  await brandSlug.fill("draft-brand-slug");
  const brandingRequests = requestCounts.get("/api/v1/settings/branding") ?? 0;
  await switchAdminLocaleWithKeyboard(page, "en");
  await page.waitForTimeout(500);
  await expect(page.getByLabel(adminLabel("settings.branding.brandSlug", "en"))).toHaveValue(
    "draft-brand-slug"
  );
  expect(requestCounts.get("/api/v1/settings/branding") ?? 0).toBe(brandingRequests);

  const blogPath = await firstRouteHref(page, "/blogs", /^\/blogs\/[0-9a-f-]{20,}$/i);
  expect(blogPath).toBeTruthy();
  await page.goto(`${adminBaseUrl()}${blogPath}`);
  const blogSettings = page.getByRole("region", {
    name: adminLabel("content.editorial.blogListing", "en")
  });
  await blogSettings.scrollIntoViewIfNeeded();
  const authorInput = blogSettings.getByRole("textbox", {
    name: adminLabel("content.blog.fields.authorName", "en")
  });
  await authorInput.fill("Unsaved Blog review draft");
  const settingsPath = `/api/v1/cms/pages${blogPath}/settings`;
  const blogRequests = requestCounts.get(settingsPath) ?? 0;

  await switchAdminLocaleWithKeyboard(page, "ar");
  await page.waitForTimeout(500);
  await expect(
    page.getByRole("textbox", {
      name: adminLabel("content.blog.fields.authorName", "ar")
    })
  ).toHaveValue("Unsaved Blog review draft");
  expect(requestCounts.get(settingsPath) ?? 0).toBe(blogRequests);
});

test("review regression: visible validation feedback follows the current locale", async ({
  page
}) => {
  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pricing/plans/new`);
  await page
    .getByRole("button", { name: adminLabel("pricing.plans.actions.create", "en"), exact: true })
    .click();
  await expect(
    page.getByText(adminLabel("pricing.validation.identity", "en"), { exact: true })
  ).toBeVisible();

  await switchAdminLocaleWithKeyboard(page, "ar");
  await expect(
    page.getByText(adminLabel("pricing.validation.identity", "ar"), { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText(adminLabel("pricing.validation.identity", "en"), { exact: true })
  ).toHaveCount(0);
});

test("review regression: preview chrome follows Admin Arabic while content stays English", async ({
  page
}) => {
  test.setTimeout(120_000);
  await setAdminLocale(page, "en");
  await loginAsSeededAdmin(page);
  await switchAdminLocaleWithKeyboard(page, "ar");
  const pageEditor = await firstRouteHref(page, "/pages", /^\/pages\/[0-9a-f-]{20,}$/i);
  expect(pageEditor).not.toBeNull();
  await page.goto(`${adminBaseUrl()}${pageEditor}`);

  const stage = page.locator(".visual-preview-stage");
  await expect(stage).toBeVisible({ timeout: 30_000 });
  if ((await stage.getAttribute("data-preview-language")) !== "en") {
    await page
      .getByRole("button", {
        name: adminLabel("pageBuilder.preview.inEnglish", "ar"),
        exact: true
      })
      .click();
  }
  await expect(stage).toHaveAttribute("data-preview-language", "en");

  const preview = page.frameLocator("iframe.visual-preview-frame");
  const toolbar = preview.getByRole("toolbar").first();
  await expect(toolbar).toHaveAttribute("dir", "rtl", { timeout: 30_000 });
  await expect(
    preview.getByRole("button", { name: "تعديل القسم", exact: true }).first()
  ).toBeVisible();
  await expect(preview.getByRole("button", { name: "Edit Section", exact: true })).toHaveCount(0);
});
