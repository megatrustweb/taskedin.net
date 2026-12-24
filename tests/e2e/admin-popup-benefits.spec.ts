import { test } from "./helpers/admin-test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { expect } from "@playwright/test";
import { expectNoDocumentOverflow, setAdminLocale } from "./helpers/admin-localization";

test("Offer benefits remain live through remove, add, collapse and drag without saving", async ({
  page
}, info) => {
  test.setTimeout(110000);
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "en");
  const image = {
    id: "benefit-test",
    fileType: "IMAGE",
    category: "IMAGE",
    fileName: "test.png",
    mimeType: "image/png",
    publicUrl: "/brand/taskedin-favicon.png",
    width: 180,
    height: 180
  };
  await page.route("**/api/v1/media/options", (r) => r.fulfill({ json: [image] }));
  const content = {
    headline: "Book an introduction",
    description: "Pick a time to get started.",
    dismissLabel: "Don't show again",
    closeLabel: "Close",
    imageAlt: "Preview",
    ctaLabel: "",
    benefits: [{ id: "one", text: "Quick setup" }]
  };
  const offer = {
    kind: "OFFER",
    nameAr: "عرض",
    nameEn: "Offer",
    contentAr: { ...content, headline: "ابدأ الآن", benefits: [{ id: "one", text: "إعداد سريع" }] },
    contentEn: content,
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    priority: 0,
    delayMs: 0,
    sharedMediaId: image.id,
    mediaIdAr: null,
    mediaIdEn: null,
    config: { destination: null, openInNewTab: false, closeOnBackdrop: true, closeOnEscape: true }
  };
  await page.route("**/api/v1/cms/popups/types", (r) =>
    r.fulfill({
      json: {
        items: [
          { kind: "OFFER", defaults: offer },
          { kind: "CONTACT_FORM", defaults: null }
        ]
      }
    })
  );
  await page.goto(adminBaseUrl() + "/popups/new");
  const preview = page.frameLocator(".visual-preview-frame");
  const benefits = preview.locator(".promotional-popup__benefits>li");
  await expect(benefits).toHaveCount(1, { timeout: 30000 });
  await expect(page.locator("#popup-tab-media")).toHaveCount(0);
  await expect(page.locator("#popup-shared-media")).toBeVisible();
  await page.locator("#popup-tab-benefits").click();
  const rows = page.locator("[data-popup-benefit]");
  await rows.first().getByRole("button", { name: "Remove", exact: true }).click();
  await expect(rows).toHaveCount(0);
  await expect(preview.locator(".promotional-popup__content[data-message-only]")).toBeVisible();
  await expect(preview.locator(".promotional-popup__copy")).toHaveCSS("align-content", "center");
  const add = page.getByRole("button", { name: "Add benefit", exact: true });
  await add.click();
  await expect(benefits).toHaveCount(1);
  await expect(benefits.first()).toContainText("Benefit 1");
  await expect(rows.first().locator("#popup-benefit-0-en")).toBeVisible();
  await rows.first().locator("#popup-benefit-0-en").fill("Ready in minutes");
  await expect(benefits.first()).toContainText("Ready in minutes");
  await rows.first().locator("button[aria-expanded]").first().click();
  await add.click();
  await expect(benefits).toHaveCount(2);
  await rows.last().locator("button[aria-expanded]").first().click();
  const grip = rows.last().getByRole("button", { name: "Drag to reorder" });
  await grip.scrollIntoViewIfNeeded();
  const from = await grip.boundingBox();
  const to = await rows.first().boundingBox();
  await page.mouse.move(from!.x + 10, from!.y + 10);
  await page.mouse.down();
  await page.mouse.move(to!.x + 25, to!.y + 25, { steps: 10 });
  await page.mouse.up();
  await expect(benefits.last()).toContainText("Ready in minutes");
  await rows.first().locator("button[aria-expanded]").first().click();
  for (const width of [390, 720, 1024, 1440, 1728]) {
    await page.setViewportSize({ width, height: 920 });
    await expectNoDocumentOverflow(page);
    if (width === 1440 || width === 390)
      await rows.first().screenshot({ path: info.outputPath("benefits-" + width + ".png") });
  }
});
