import { expect, type Page } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  adminLocales,
  expectAdminDocument,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

const library = `${adminBaseUrl()}/pages/blocks`;
const preview = (page: Page) => page.frameLocator("iframe.visual-preview-frame");

// The preview frame can load before the renderer receives its first message.
const previewReadyTimeout = 30_000;
async function expectEditorPreview(page: Page) {
  await expect(preview(page).locator('[data-admin-preview-mode="composition"]')).toHaveCount(1, {
    timeout: previewReadyTimeout
  });
}

for (const locale of adminLocales) {
  const ar = locale === "ar";
  const edit = (name: string) => (ar ? `تعديل ${name}` : `Edit ${name}`);
  const search = (page: Page) =>
    page.getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale));
  async function openEditor(page: Page, query: string, name: string) {
    await page.goto(library);
    await expectAdminDocument(page, locale);
    await search(page).fill(query);
    await page.getByRole("link", { name: edit(name), exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true }).first()).toBeVisible();
    await expect(page.locator(".visual-preview-frame")).toBeAttached();
    await expectEditorPreview(page);
  }

  test(`${locale} Block aliases, usage, independent article controls and template previews`, async ({
    page
  }) => {
    test.setTimeout(180_000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    await page.goto(library);
    await expectAdminDocument(page, locale);
    const featured = ar ? "مقال مميّز" : "Featured Article";
    await search(page).fill(featured);
    const usage = page.getByRole("button", {
      name: ar ? /الصفحات التي تستخدم مقال مميّز/ : /Pages using Featured Article/
    });
    await usage.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link").first()).toHaveAttribute("href", /^\/pages\//);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.getByRole("link", { name: edit(featured), exact: true }).click();
    await expectEditorPreview(page);
    await expect(preview(page).locator('[data-widget-preset="blogsFeatured"]')).toBeVisible();
    await expect(preview(page).locator(".blogs-index-card")).toHaveCount(0);
    await expect(
      page.getByText(adminLabel("widgets.field.featuredLabel", locale), { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText(adminLabel("widgets.field.searchPlaceholder", locale), { exact: true })
    ).toHaveCount(0);

    const advanced = page.getByRole("tab", {
      name: adminLabel("pageBuilder.inspector.tab.advanced", locale)
    });
    const limit = page.getByRole("spinbutton", {
      name: adminLabel("widgets.field.featuredLimit", locale)
    });
    await limit.fill("1");
    await expect(preview(page).locator(".blogs-index-featured-card")).toHaveCount(1);
    await limit.fill("0");
    await expect(preview(page).locator(".blogs-index-empty")).toBeVisible();
    await limit.fill("3");
    await advanced.click();
    await expect(limit).toHaveCount(0);
    for (const key of [
      "widgets.field.autoplay",
      "widgets.field.loop",
      "widgets.field.pauseOnHold"
    ] as const) {
      await expect(
        page.getByRole("checkbox", { name: adminLabel(key, locale), exact: true })
      ).toBeChecked();
    }
    const hover = page.getByRole("checkbox", {
      name: adminLabel("widgets.field.pauseOnHover", locale),
      exact: true
    });
    const hold = page.getByRole("checkbox", {
      name: adminLabel("widgets.field.pauseOnHold", locale),
      exact: true
    });
    const rail = preview(page).locator(".blogs-index-featured .home-carousel");
    await expect(hover).not.toBeChecked();
    await hover.check();
    await hold.uncheck();
    await expect(rail).toHaveAttribute("data-pause-on-hover", "true");
    await expect(rail).toHaveAttribute("data-pause-on-hold", "false");
    const interval = page.getByRole("spinbutton", {
      name: adminLabel("widgets.field.autoplayIntervalMs", locale)
    });
    await expect(interval).toHaveValue("3500");
    await expect(interval).toHaveAttribute("step", "1");
    await interval.press("ArrowUp");
    await expect(interval).toHaveValue("3501");
    await expect(rail).toHaveAttribute("data-autoplay-interval", "3501");

    await openEditor(
      page,
      ar ? "قائمة مقالات المدونة" : "Blogs Index Listing",
      ar ? "شبكة المقالات" : "Article Grid"
    );
    await expect(preview(page).locator('[data-widget-preset="blogsIndex"]')).toBeVisible();
    await expect(preview(page).locator(".blogs-index-featured-card")).toHaveCount(0);
    await expect(
      page.getByText(adminLabel("widgets.field.searchPlaceholder", locale), { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText(adminLabel("widgets.field.featuredLabel", locale), { exact: true })
    ).toHaveCount(0);

    await advanced.click();
    await expect(limit).toHaveCount(0);
    const filter = page.getByRole("checkbox", {
      name: adminLabel("widgets.field.categoriesEnabled", locale)
    });
    await expect(filter).toBeChecked();
    await filter.uncheck();
    await expect(preview(page).locator(".blogs-index-categories")).toHaveCount(0);
    await page
      .getByRole("spinbutton", { name: adminLabel("widgets.field.pageSize", locale) })
      .fill("2");
    await expect(preview(page).locator(".blogs-index-card")).toHaveCount(2);
    await openEditor(page, "Feature Product Tour", ar ? "معرض صور مشروحة" : "Captioned Gallery");
    await expect(page.locator('select option[value="v3"]')).toHaveCount(0);
    await openEditor(page, "Feature Guide", ar ? "دليل الميزة" : "Feature Guide");
    await expect(preview(page).locator(".feature-guide")).toBeVisible();
    const link = page.getByRole("link", {
      name: adminLabel("widgets.templatePreview.open", locale)
    });
    await expect(link).toHaveAttribute("href", /^\/pages\/templates\/[^/]+\/preview$/);
    const [full] = await Promise.all([page.waitForEvent("popup"), link.click()]);
    try {
      await expect(preview(full).locator(".feature-guide")).toHaveCount(1);
      await expect(preview(full).locator("main section").nth(2)).toHaveClass(
        /featureDetailRelated/
      );
      await expect(preview(full).locator("main section").nth(3)).toHaveClass(/featureDetailCta/);
    } finally {
      await full.close();
    }
    await openEditor(page, "Blog Post Hero", ar ? "غلاف المقال" : "Article Cover");
    await expect(preview(page).locator(".article-hero")).toBeVisible();
    await expect(preview(page).locator(".article-reading")).toHaveCount(0);
    await openEditor(page, "Blog Post Content", ar ? "متن المقال" : "Article Body");
    await expect(preview(page).locator(".article-reading")).toBeVisible();
    await expect(preview(page).locator(".article-hero")).toHaveCount(0);
  });
}

const previewGroups = {
  "Feature and Blog": [
    ["blog_index", 4],
    ["blog_post", 3],
    ["features_index", 3],
    ["feature_detail", 8]
  ],
  "Home and About": [
    ["home", 18],
    ["about", 9]
  ],
  "support and pricing": [
    ["faq", 3],
    ["onboarding", 4],
    ["contact", 4],
    ["policy", 4],
    ["pricing", 6],
    ["not_found", 1],
    ["custom", 1]
  ]
} as const;

function gridSelector(type: string, key: string) {
  if (type === "custom") return "[data-custom-code-thumbnail]";
  if (type === "not_found") return ".status-message";
  if (key.includes(".feature_guide.")) return ".feature-guide";
  if (key === "blog_post.blog_listing.blogsRelated") return '[data-widget-preset="blogsRelated"]';
  if (type === "blog_post")
    return key.includes(".inner_hero.") ? ".article-hero" : ".article-reading";
  if (type === "blog_index" || type === "feature_detail" || type === "features_index")
    return `[data-widget-preset="${key.split(".")[2]}"]`;
  return ".section-shell";
}

for (const locale of adminLocales) {
  for (const [area, categoryCounts] of Object.entries(previewGroups)) {
    test(`${locale} Block grid previews each ${area} section in its source context`, async ({
      page
    }) => {
      test.setTimeout(240_000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, locale);
      await page.goto(library);
      const category = page.getByRole("combobox", {
        name: adminLabel("pageBuilder.blocks.category", locale),
        exact: true
      });
      await category.selectOption(categoryCounts[0][0]);
      await page
        .getByRole("button", { name: adminLabel("pageBuilder.blocks.gridView", locale) })
        .click();
      const cards = page.locator("article.blocks-grid-card");
      for (const [type, count] of categoryCounts) {
        await category.selectOption(type);
        await expect(cards).toHaveCount(count);
        const prefix = (type === "custom" ? "global" : type) + ".";
        await expect(cards.first().locator("code")).toContainText(prefix);
        for (const card of await cards.all()) {
          const key = await card.locator("code").innerText();
          expect(key.startsWith(prefix)).toBe(true);
          await card.scrollIntoViewIfNeeded();
          const frame = card.frameLocator("iframe.block-preview-thumbnail__frame");
          await expect(frame.locator('[data-admin-preview-mode="thumbnail"]'), key).toHaveAttribute(
            "lang",
            locale,
            { timeout: previewReadyTimeout }
          );
          const section = frame.locator(gridSelector(type, key)).first();
          await expect(section, key).toBeVisible();
          // Inspect the actual registered renderer, including alternate owner contexts.
          // Authored line breaks belong to section copy, not the isolated code document.
          if (type !== "custom") {
            const collapsed = await section
              .locator("h1,h2,.cms-section-heading__description")
              .evaluateAll((nodes) =>
                nodes
                  .filter(
                    (node) =>
                      !node.closest(".article-prose,.sr-only,[class*='rich-text']") &&
                      !node.classList.contains("sr-only") &&
                      !["pre-line", "pre-wrap", "break-spaces"].includes(
                        getComputedStyle(node).whiteSpace
                      )
                  )
                  .map((node) => [node.tagName, node.className, getComputedStyle(node).whiteSpace])
              );
            expect(collapsed, key).toEqual([]);
          }
        }
        for (const width of [390, 720, 1024, 1440, 1728]) {
          await page.setViewportSize({ width, height: 900 });
          await expect
            .poll(() =>
              page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
            )
            .toBeLessThanOrEqual(1);
        }
      }
    });
  }
}
