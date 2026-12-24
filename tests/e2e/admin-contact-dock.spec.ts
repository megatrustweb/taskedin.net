import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { setAdminLocale, expectNoDocumentOverflow } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const language of ["en", "ar"] as const) {
  test(
    language + " floating contact changes preview before the footer save",
    async ({ page }, testInfo) => {
      test.setTimeout(150000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, language);
      const writes: unknown[] = [];
      await page.route("**/api/v1/footer/sections/*", async (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        const body = route.request().postDataJSON();
        writes.push(body);
        return route.fulfill({
          json: {
            ...body,
            id: new URL(route.request().url()).pathname.split("/").at(-1),
            ordering: 0,
            version: body.expectedVersion + 1
          }
        });
      });
      await page.setViewportSize({ width: 1440, height: 940 });
      await page.goto(adminBaseUrl() + "/site/footer/main?language=" + language);
      const name = /Floating contact menu|قائمة التواصل العائمة/;
      await page.getByRole("button", { name }).first().click();
      const fields = page.getByRole("group", { name });
      const enabled = fields.getByRole("checkbox").first();
      const frame = page.frameLocator(".visual-preview-stage iframe");
      const contact = frame.locator("[data-contact-dock] button");
      const label = language === "ar" ? "تواصل مع فريقنا" : "Contact our team";
      await expect(enabled).toBeChecked();
      await fields.locator("input:not([type=checkbox])").fill(label);
      const retry = page.getByRole("button", { name: /Retry preview|إعادة تحميل المعاينة/ });
      let retried = false;
      await expect
        .poll(
          async () => {
            if (!retried && (await retry.isVisible())) {
              retried = true;
              await retry.click();
            }
            return contact.count();
          },
          { timeout: 49000 }
        )
        .toBe(1);
      await expect(contact).toHaveAttribute("aria-label", label);
      await fields
        .getByRole("button", { name: /Move .* down|نقل .* لأسفل/ })
        .first()
        .click();
      await expect(frame.locator("#site-quick-contact a").first()).toHaveAttribute(
        "href",
        /^https?:/
      );
      await enabled.uncheck();
      await expect(contact).toHaveCount(0);
      await enabled.check();
      await expect(contact).toHaveCount(1);
      const add = fields.getByRole("button", { name: /Add channel|إضافة قناة/ });
      await add.click();
      await fields.getByRole("textbox", { name: /Tooltip text|نص التلميح/ }).fill("Quick support");
      await fields
        .getByRole("textbox", { name: /URL or path|الرابط أو المسار/ })
        .fill("https://example.org/help");
      await fields.getByRole("button", { name: /^Icon gallery$|^معرض الأيقونات$/ }).click();
      const custom = frame.locator('#site-quick-contact a[href="https://example.org/help"]');
      await expect(custom).toHaveCount(1);
      await expect(custom.locator("bdi")).toHaveText("Quick support");
      await fields
        .getByRole("button", { name: /Remove Quick support|إزالة Quick support/ })
        .click();
      await expect(custom).toHaveCount(0);
      for (const width of [390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 940 });
        await expectNoDocumentOverflow(page);
        await expect
          .poll(() => fields.evaluate((node) => node.scrollWidth - node.clientWidth))
          .toBeLessThanOrEqual(1);
        if (width === 1440)
          await fields.screenshot({ path: testInfo.outputPath("floating-menu.png") });
      }
      expect(writes).toHaveLength(0);
      await page
        .locator("aside")
        .filter({ has: fields })
        .getByRole("button", { name: /^(Save changes|حفظ التغييرات)$/ })
        .click();
      await expect.poll(() => writes.length).toBe(1);
      expect(writes[0]).toMatchObject({
        [language === "ar" ? "contentAr" : "contentEn"]: {
          floatingContact: { enabled: true, label, order: expect.arrayContaining(["@contact"]) }
        },
        expectedVersion: expect.any(Number)
      });
    }
  );
}
