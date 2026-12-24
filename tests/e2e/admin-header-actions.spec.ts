import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { setAdminLocale, expectNoDocumentOverflow } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

for (const language of ["en", "ar"] as const) {
  test(
    language + " main header keeps edits in preview until explicitly saved",
    async ({ page }, testInfo) => {
      test.setTimeout(130000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, language);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const writes: {
        headerConfig: { actions: { id: string; buttonStyle?: string }[] };
        expectedUpdatedAt: string;
      }[] = [];
      const unexpected: string[] = [];
      await page.route("**/api/v1/**", async (route) => {
        const request = route.request();
        if (["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.continue();
        if (
          request.method() === "PATCH" &&
          new URL(request.url()).pathname === "/api/v1/settings/branding"
        ) {
          writes.push(request.postDataJSON());
          return route.fulfill({ json: { updatedAt: new Date().toISOString() } });
        }
        unexpected.push(request.method() + " " + new URL(request.url()).pathname);
        return route.abort();
      });
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.goto(adminBaseUrl() + "/site/header/main");
      const sidebar = page
        .locator("aside")
        .filter({ has: page.getByRole("button", { name: /^(Buttons|الأزرار)$/ }) });
      const search = sidebar.getByRole("searchbox");
      await expect(search).toBeVisible({ timeout: 30000 });
      const save = sidebar.getByRole("button", { name: /^(Save changes|حفظ التغييرات)$/ });
      await expect(save).toBeDisabled();
      const down = sidebar.locator('button[id$="-move-1"]').first();
      const initial = await down.getAttribute("id");
      await down.click();
      await expect(down).not.toHaveAttribute("id", initial!);
      await expect(save).toBeEnabled();
      await sidebar.locator('button[id$="-move--1"]').nth(1).click();
      await expect(down).toHaveAttribute("id", initial!);
      await search.fill(language === "ar" ? "Pricing" : "الأسعار");
      await expect(sidebar.getByRole("button", { name: /Pricing|الأسعار/ }).first()).toBeVisible();
      await search.clear();
      await sidebar.getByRole("button", { name: /^(Buttons|الأزرار)$/ }).click();
      const trigger = sidebar.locator('button[id^="widget-button-header:"]:visible').first();
      const actionId = (await trigger.getAttribute("id"))!.replace("widget-button-header:", "");
      await trigger.click();
      const dialog = page.getByRole("dialog");
      const next = dialog.locator('button[value="main1"]');
      await expect(next).toBeVisible();
      await next.click();
      const frame = page.frameLocator(".visual-preview-stage iframe");
      // A cold development server can outlast the preview handshake. Retry the
      // same draft through its visible control and verify the edited preview.
      const retry = page.getByRole("button", { name: /Retry preview|إعادة تحميل المعاينة/ });
      let retried = false;
      await expect
        .poll(
          async () => {
            if (!retried && (await retry.isVisible())) {
              retried = true;
              await retry.click();
            }
            return frame.locator(".shell-actions--desktop a.block-button--main1").count();
          },
          { timeout: 40000 }
        )
        .toBeGreaterThan(0);
      await expect(
        frame.locator(".shell-mobile-actions a.block-button--main1").first()
      ).toBeAttached();
      await expect(save).toBeEnabled();
      await expect(trigger.locator('[data-style="main1"]')).toBeAttached();
      for (const width of [390, 720, 1024, 1440, 1728]) {
        await page.setViewportSize({ width, height: 950 });
        await expectNoDocumentOverflow(page);
        await expect
          .poll(() => sidebar.evaluate((el) => el.scrollWidth - el.clientWidth))
          .toBeLessThanOrEqual(1);
        if (width === 390 || width === 1440)
          await sidebar.screenshot({ path: testInfo.outputPath("header-" + width + ".png") });
      }
      await sidebar
        .getByRole("button", { name: /Move Action 1 down|نقل إجراء [١1] إلى أسفل/ })
        .click();
      await expect(frame.locator(".shell-actions--desktop a").nth(1)).toHaveClass(
        /block-button--main1/
      );
      expect(writes).toHaveLength(0);
      await save.click();
      await expect.poll(() => writes.length).toBe(1);
      expect(
        writes[0]!.headerConfig.actions.find((item) => item.id === actionId)?.buttonStyle
      ).toBe("main1");
      expect(writes[0]!.headerConfig.actions[1]?.id).toBe(actionId);
      expect(writes[0]!.expectedUpdatedAt).toBeTruthy();
      expect(unexpected).toEqual([]);
      await expect(save).toBeDisabled();
    }
  );
}
