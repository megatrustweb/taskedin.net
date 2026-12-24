import { expect } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  adminLabel,
  adminLocales,
  expectAdminDocument,
  setAdminLocale
} from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

const sections = [
  { en: "Device Hero", ar: "مقدمة بأجهزة", key: "deviceHero", count: 3 },
  { en: "Backdrop Carousel", ar: "شريط صور خلفية", key: "useCasesSlider", count: 4 },
  { en: "Quote Carousel", ar: "شريط اقتباسات", key: "testimonialCarousel", count: 6 },
  { en: "List Banner", ar: "دعوة بقائمة", key: "listBanner", count: 4 }
] as const;

for (const locale of adminLocales) {
  test(`${locale} card visibility is responsive and reversible without saving`, async ({
    page
  }) => {
    test.setTimeout(180_000);
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, locale);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const section of sections) {
      await page.setViewportSize({ width: 1440, height: 960 });
      await page.goto(adminBaseUrl() + "/pages/blocks");
      await expectAdminDocument(page, locale);
      await page
        .getByPlaceholder(adminLabel("pageBuilder.blocks.filters.search", locale))
        .fill(section[locale]);
      const edit = (locale === "ar" ? "تعديل " : "Edit ") + section[locale];
      await page.getByRole("link", { name: edit, exact: true }).click();
      const panel = page.getByRole("region", {
        name: adminLabel(`widgets.display.${section.key}`, locale)
      });
      await expect(panel).toBeVisible({ timeout: 35_000 });
      const checkboxes = panel.getByRole("checkbox");
      await expect(checkboxes).toHaveCount(section.count);
      const first =
        section.key === "deviceHero" ? panel.locator("[name=showTrustpilot]") : checkboxes.first();
      const checked = await first.isChecked();
      await first.press("Space");
      await expect(first).toBeChecked({ checked: !checked });
      if (section.key === "deviceHero") {
        await expect(page.locator("#widget-trustpilotExternalLinkKey")).toBeVisible({
          visible: !checked
        });
      }
      if (section.key === "listBanner") {
        await expect(panel.getByRole("radio")).toHaveCount(3);
        await expect(panel.getByRole("radio").first()).toBeDisabled({ disabled: checked });
      }
      const undo = page.locator("[data-history-action=undo]:visible").first();
      await undo.click();
      await expect(first).toBeChecked({ checked });
      await expect(first).toBeFocused();
      await page.locator("[data-history-action=redo]:visible").first().click();
      await expect(first).toBeChecked({ checked: !checked });
      await undo.click();
      if (section.key === "deviceHero" && !checked) {
        await first.check();
        const profile = page.locator("#widget-trustpilotUrl");
        if (await profile.count()) {
          const original = await profile.inputValue();
          await profile.fill("https://example.test/review/example.test");
          await expect(profile).toHaveAttribute("aria-invalid", "true");
          await profile.fill("https://www.trustpilot.com/review/example.test");
          await expect(profile).not.toHaveAttribute("aria-invalid", "true");
          await profile.fill(original);
        }
        await first.uncheck();
        await expect(page.locator("[id^=widget-heroNote-]")).toBeVisible();
        const proof = panel.locator("[name=showEvidence]");
        await proof.check();
        await expect(page.locator("[id^=widget-evidenceText-]")).toBeVisible();
        await expect(page.locator("#widget-evidenceStars")).toBeVisible();
        await proof.uncheck();
        await expect(page.locator("[id^=widget-evidenceText-]")).toHaveCount(0);
      }
      if (section.key === "testimonialCarousel") {
        const score = page
          .getByRole("textbox", { name: adminLabel("widgets.field.rating", locale) })
          .first();
        const original = await score.inputValue();
        await score.fill(locale === "ar" ? "٥٫٧" : "5.7");
        await expect(score).toHaveAttribute("aria-invalid", "true");
        await undo.click();
        await expect(score).toHaveValue(original);
        await expect(score).not.toHaveAttribute("aria-invalid", "true");
      }
      if (section.key === "listBanner" && checked) {
        const options = panel.getByRole("radio");
        const alternative = options.nth((await options.first().isChecked()) ? 1 : 0);
        await alternative.check();
        await expect(alternative).toBeChecked();
        await undo.click();
        await expect(alternative).not.toBeChecked();
      }
      for (const width of [1600, 1200, 840, 600, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(panel).toBeVisible();
        expect(
          await panel.evaluate((node) => node.scrollWidth - node.clientWidth)
        ).toBeLessThanOrEqual(1);
        if (width === 1600 || width === 390) {
          await panel.evaluate((node) =>
            node.scrollIntoView({ block: "center", behavior: "instant" })
          );
          await first.click({ trial: true });
          await panel.screenshot({ path: test.info().outputPath(`${section.key}-${width}.png`) });
        }
      }
      await panel.evaluate((node) => (node.style.zoom = "2"));
      expect(
        await panel.evaluate((node) => node.scrollWidth - node.clientWidth)
      ).toBeLessThanOrEqual(1);
    }
  });
}
