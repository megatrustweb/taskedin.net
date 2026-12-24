import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel, setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const locale of ["en", "ar"] as const) {
  test(
    locale + " full screen article keeps its toolbar, text selection and shared history",
    async ({ page }) => {
      test.setTimeout(150000);
      page.setDefaultTimeout(12000);
      const ar = locale === "ar";
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, locale);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(adminBaseUrl() + "/pages/blocks");
      await page
        .getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale))
        .fill("Blog Post Content");
      await page
        .getByRole("link", { name: ar ? "تعديل متن المقال" : "Edit Article Body", exact: true })
        .click();
      const text = page.locator("#widget-html-" + locale);
      const sample = ar
        ? "كيف تتخذ قرارات أفضل مع فريقك؟"
        : "How can your team make better decisions?";
      const expand = page
        .getByRole("button", { name: adminLabel("widgets.article.expand", locale) })
        .first();
      const modal = page.getByRole("dialog", {
        name: adminLabel("widgets.article.fullTitle", locale),
        exact: true
      });
      const collapse = modal.getByRole("button", {
        name: adminLabel("widgets.article.collapse", locale)
      });
      const undo = modal.locator("[data-history-action=undo]");
      const redo = modal.locator("[data-history-action=redo]");
      await expect(text).toBeVisible({ timeout: 30000 });
      await text.fill(sample);
      await text.press("Control+a");
      await expand.click();
      await expect(modal).toBeVisible();
      await expect(text).toBeFocused();
      await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toEqual(sample);
      await expect(undo).toBeEnabled();
      await modal
        .getByRole("button", { name: adminLabel("common.editor.bold", locale), exact: true })
        .click();
      await expect(text.locator("strong,b")).toHaveText(sample);
      await undo.click();
      await expect(text.locator("strong,b")).toHaveCount(0);
      await expect(text).toBeFocused();
      await text.press("Control+Shift+z");
      await expect(text.locator("strong,b")).toHaveText(sample);
      await expect(undo).toBeEnabled();
      await text.press("Control+a");
      await text.press("Control+k");
      const link = modal.locator("input[data-history-local]");
      await expect(link).toBeFocused();
      await link.press("Escape");
      await expect(link).toBeHidden();
      await expect(modal).toBeVisible();
      await text.press("Control+a");
      await text.press("Control+k");
      await link.fill("javascript:invalid");
      await link.press("Enter");
      await expect(link).toHaveAttribute("aria-invalid", "true");
      await link.fill("/pricing");
      await link.press("Enter");
      await expect(text.locator("a")).toHaveAttribute("href", "/pricing");
      await undo.click();
      await expect(text.locator("a")).toHaveCount(0);
      await redo.click();
      await expect(text.locator("a")).toHaveAttribute("href", "/pricing");
      await expect(undo).toBeEnabled();
      await text.press("Control+a");
      const paragraph = ar
        ? "ابدأ بتحديد الهدف من الاجتماع، وامنح كل عضو في الفريق فرصة لعرض رأيه. وثّق القرار واتفقوا على موعد المتابعة."
        : "Start by explaining the purpose of the meeting. Give everyone a chance to share their perspective, record the decision and agree on a date to follow up.";
      await text.evaluate(
        (el, html) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData("text/html", html);
          el.dispatchEvent(
            new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
          );
        },
        "<h2>" + sample + "</h2>" + ("<p>" + paragraph + "</p>").repeat(61)
      );
      await expect(text.locator("p")).toHaveCount(61);
      const toolbar = modal.getByRole("toolbar");
      const scroller = modal.locator("[data-history-scroll]");
      for (const width of [390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 850 });
        await scroller.evaluate((el) => {
          el.scrollTop = 0;
        });
        const top = (await toolbar.boundingBox())!.y;
        const stats = await scroller.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
          return { scroll: el.scrollTop, overflow: el.scrollWidth - el.clientWidth };
        });
        expect(stats.scroll).toBeGreaterThan(1000);
        expect(stats.overflow).toBeLessThanOrEqual(1);
        await expect(toolbar).toBeInViewport({ ratio: 1 });
        expect((await toolbar.boundingBox())!.y).toEqual(top);
        await expect(collapse).toBeInViewport();
        expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
          1
        );
        if (width === 390 || width === 1440) {
          await scroller.evaluate((el) => {
            el.scrollTop = 0;
          });
          await page.screenshot({
            path: test.info().outputPath("article-" + locale + "-" + width + ".png")
          });
        }
      }
      await toolbar.locator(".localized-language-select").click();
      const other = modal.locator("#widget-html-" + (ar ? "en" : "ar"));
      await other.fill("Second language");
      await undo.click();
      await expect(other).toBeFocused();
      await undo.click();
      await expect(text).toBeFocused();
      await expect(text.locator("strong,b")).toHaveText(sample);
      await redo.click();
      await expect(text.locator("p")).toHaveCount(61);
      await expect(undo).toBeEnabled();
      await toolbar
        .getByRole("button", { name: adminLabel("widgets.article.insert", locale) })
        .click();
      await expect(page.locator(".media-dialog-backdrop")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".media-dialog-backdrop")).toBeHidden();
      await expect(modal).toBeVisible();
      await collapse.click();
      await expect(modal).toBeHidden();
      await expect(text).toBeFocused();
      await text.press("Control+z");
      await expect(text.locator("strong,b")).toHaveText(sample);
      await expect(page.locator("[data-history-action=redo]:visible").first()).toBeEnabled();
      await expand.click();
      await expect(text).toBeFocused();
      await redo.click();
      await expect(text.locator("p")).toHaveCount(61);
      await expect(text).toBeFocused();
      await text.press("Escape");
      await expect(modal).toBeHidden();
      await expect(text.locator("p")).toHaveCount(61);
      await expect(page.locator("[inert] .page-visual-editor")).toHaveCount(0);
      // A local picker result exercises image insertion without uploading or saving media.
      const image = {
        id: "e218f9dd-b194-4fe1-9143-51b0668c7533",
        publicUrl: "/uploads/article-example.png",
        fileName: "article-example.png",
        fileType: "IMAGE",
        category: "IMAGE",
        mimeType: "image/png",
        fileSize: 1024,
        createdAt: "2026-01-01T00:00:00.000Z"
      };
      await page.route(
        (url) => url.pathname === "/api/v1/media",
        (route) =>
          route.fulfill({
            json: {
              items: [image],
              pagination: { page: 1, pageSize: 24, totalItems: 1, totalPages: 1 }
            }
          })
      );
      await page.route("**/uploads/article-example.png", (route) => route.fulfill({ status: 204 }));
      await expand.click();
      await expect(text).toBeFocused();
      await text.press("Control+End");
      await toolbar
        .getByRole("button", { name: adminLabel("widgets.article.insert", locale) })
        .click();
      await page.locator(".media-dialog-backdrop [data-media-id]").first().click();
      await page.locator(".media-dialog-backdrop .media-chooser-confirm .button").click();
      const continuation = page.locator("#widget-figure-html-1-" + locale);
      await expect(continuation).toBeVisible();
      await continuation.fill(sample);
      await continuation.press("Control+a");
      await toolbar
        .getByRole("button", { name: adminLabel("common.editor.italic", locale), exact: true })
        .click();
      await expect(continuation.locator("em,i")).toHaveText(sample);
      await undo.click();
      await expect(continuation).toBeFocused();
      await expect(continuation.locator("em,i")).toHaveCount(0);
      await collapse.click();
      await expect(continuation).toBeFocused();
      await continuation
        .locator("..")
        .getByRole("button", { name: adminLabel("widgets.article.expand", locale) })
        .click();
      await expect(continuation).toBeFocused();
      await redo.click();
      await expect(continuation.locator("em,i")).toHaveText(sample);
      await expect(text.locator("p")).toHaveCount(61);
      const card = modal.locator("[data-history-item]").first();
      const toggle = card.locator("header button[aria-controls]").first();
      const italic = toolbar.getByRole("button", {
        name: adminLabel("common.editor.italic", locale),
        exact: true
      });
      await toggle.click();
      await expect(continuation).toBeHidden();
      await expect(italic).toBeDisabled();
      await toggle.click();
      await expect(italic).toBeEnabled();
      await card.locator("header button:has(.lucide-trash-2)").click();
      const confirmation = modal.getByRole("alertdialog");
      await expect(confirmation).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(confirmation.locator(":focus")).toHaveCount(1);
      await page.keyboard.press("Control+z");
      await expect(continuation.locator("em,i")).toHaveText(sample);
      await page.keyboard.press("Escape");
      await expect(confirmation).toBeHidden();
      await expect(modal).toBeVisible();
      await expect(undo).toBeEnabled();
      await undo.click();
      await undo.click();
      await undo.click();
      await expect(continuation).toHaveCount(0);
      await expect(modal).toBeVisible();
    }
  );
}
