import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { adminLabel, setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const locale of ["en", "ar"] as const) {
  test(locale + " visual article editing, language selection and history", async ({ page }) => {
    test.setTimeout(150_000);
    page.setDefaultTimeout(12000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    await page.goto(adminBaseUrl() + "/pages/blocks");
    await page
      .getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale))
      .fill("Blog Post Content");
    await page
      .getByRole("link", {
        name: locale === "ar" ? "تعديل متن المقال" : "Edit Article Body",
        exact: true
      })
      .click();
    const body = page.locator("#widget-html-" + locale);
    await expect(body).toBeVisible({ timeout: 35000 });
    const undo = page.locator("[data-history-action=undo]:visible").first();
    const redo = page.locator("[data-history-action=redo]:visible").first();
    await expect(undo).toBeDisabled();
    const text = locale === "ar" ? "تطوير مهارات الفريق" : "Develop team skills";
    await body.fill(text);
    await expect(body).toHaveText(text);
    await body.press("Control+a");
    await page
      .getByRole("button", { name: adminLabel("common.editor.bold", locale), exact: true })
      .first()
      .click();
    await expect(body.locator("strong,b")).toHaveText(text);
    await undo.click();
    await expect(body.locator("strong,b")).toHaveCount(0);
    await expect(body).toHaveText(text);
    await expect(body).toBeFocused();
    await expect(redo).toBeEnabled();
    await body.press("Control+Shift+z");
    await expect(body.locator("strong,b")).toHaveText(text);
    await expect(body).toBeFocused();
    await body.press("Control+a");
    await body.press("Control+k");
    const url = page.locator("#widget-html-" + locale + "-link");
    await url.fill("javascript:invalid");
    await url.press("Enter");
    await expect(url).toHaveAttribute("aria-invalid", "true");
    await url.fill("/en/pricing");
    await url.press("Enter");
    await expect(body.locator("a")).toHaveAttribute("href", "/en/pricing");
    await body.evaluate((el) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData(
        "text/html",
        '<h2>Intro</h2><p><em>Safe</em><img src="/invalid" onerror="invalid()"></p><script>invalid()</script>'
      );
      const r = document.createRange();
      r.selectNodeContents(el);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
      );
    });
    await expect(body.locator("h2")).toHaveText("Intro");
    await expect(body.locator("em,i")).toHaveText("Safe");
    await expect(body.locator("script,img,[onerror]")).toHaveCount(0);
    const languages = body.locator("..").locator(".localized-language-select");
    await languages.click();
    const other = page.locator("#widget-html-" + (locale === "en" ? "ar" : "en"));
    await expect(other).toBeVisible();
    const otherText = await other.innerHTML();
    await other.fill("Independent");
    await undo.click();
    await expect.poll(() => other.innerHTML()).toBe(otherText);
    await expect(other).toBeFocused();
    await undo.click();
    await expect(body).toBeVisible();
    await expect(body.locator("a")).toHaveAttribute("href", "/en/pricing");
    await expect(body).toBeFocused();
    await redo.click();
    await expect(body.locator("h2")).toHaveText("Intro");
    await expect(body).toBeFocused();
    await body.fill("New change");
    await expect(redo).toBeDisabled();
    await body.press("Control+End");
    await body.pressSequentially(" ABC");
    await expect(body).toHaveText("New change ABC");
    await body.press("Control+z");
    await expect(body).toHaveText("New change");
    await expect(redo).toBeEnabled();
    await body.press("Control+y");
    await expect(body).toHaveText("New change ABC");
    await expect(undo).toBeEnabled();
    await body.press("Control+a");
    const toolbar = body.locator("..").getByRole("toolbar");
    await toolbar
      .getByRole("button", { name: adminLabel("widgets.article.paragraph", locale), exact: true })
      .click();
    await expect(body.locator("p")).toHaveText("New change ABC");
    await body.press("Control+a");
    await toolbar
      .getByRole("button", { name: adminLabel("common.editor.heading", locale), exact: true })
      .click();
    await expect(body.locator("h2")).toHaveText("New change ABC");
    await undo.click();
    await expect(body.locator("h2")).toHaveCount(0);
    await body.press("Control+a");
    await toolbar
      .getByRole("button", { name: adminLabel("common.editor.bulletedList", locale), exact: true })
      .click();
    await expect(body.locator("ul li")).toHaveText("New change ABC");
    await undo.click();
    await expect(body.locator("ul")).toHaveCount(0);
    const heading =
      locale === "ar" ? "اجتماع أقصر وقرارات أوضح" : "Shorter meetings, clearer decisions";
    const example =
      locale === "ar"
        ? "<p>قبل الاجتماع، شارك <strong>سؤالًا واحدًا</strong> مع فريقك.</p><ul><li>ما القرار المطلوب؟</li><li>من هيتابع التنفيذ؟</li></ul>"
        : "<p>Before the meeting, share <strong>one question</strong> with your team.</p><ul><li>What decision do we need?</li><li>Who will follow up?</li></ul>";
    await body.press("Control+a");
    await body.evaluate(
      (editor, html) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/html", html);
        editor.dispatchEvent(
          new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
        );
        editor.blur();
        editor.scrollTop = 0;
      },
      "<h2>" + heading + "</h2>" + example
    );
    await expect(body.locator("h2")).toHaveText(heading);
    await expect(body.locator("li")).toHaveCount(2);
    await body.locator("..").screenshot({
      path: test.info().outputPath("article-" + locale + ".png"),
      animations: "disabled"
    });
    await undo.locator("..").screenshot({
      path: test.info().outputPath("history-" + locale + ".png"),
      animations: "disabled"
    });
    for (const width of [390, 720, 1024, 1440, 1728]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator("body")).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
        .toBeLessThanOrEqual(1);
    }
  });
}
