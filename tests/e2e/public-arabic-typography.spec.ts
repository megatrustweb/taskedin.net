import { expect, test } from "@playwright/test";

import { homePath } from "./helpers/public-home";

const arabicPrefix = homePath("ar").replace(/\/$/, "");
const englishPrefix = homePath("en").replace(/\/$/, "");
const materialWindowWidths = [390, 768, 1024, 1440, 1728] as const;
const arabicPublicPaths = [
  `${arabicPrefix}/`,
  `${arabicPrefix}/about-us`,
  `${arabicPrefix}/features`,
  `${arabicPrefix}/features/project-task-management`,
  `${arabicPrefix}/pricing`,
  `${arabicPrefix}/blogs`,
  `${arabicPrefix}/blogs/local-validation-readiness`,
  `${arabicPrefix}/onboarding`,
  `${arabicPrefix}/faqs`,
  `${arabicPrefix}/contact-us`,
  `${arabicPrefix}/privacy-policy`,
  `${arabicPrefix}/terms-and-conditions`,
  `${arabicPrefix}/returns-policy`
] as const;

for (const width of materialWindowWidths) {
  test(`Arabic public text uses the global family across routes at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ height: 900, width });

    for (const path of arabicPublicPaths) {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.ok(), `${path} returned ${response?.status()}`).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");

      const viewportHeight = page.viewportSize()?.height ?? 900;
      const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      const scrollStep = Math.max(240, Math.floor(viewportHeight * 0.75));
      const maxScrollTop = Math.max(0, documentHeight - viewportHeight);
      const scrollPositions = Array.from(
        { length: Math.ceil(maxScrollTop / scrollStep) + 1 },
        (_, index) => Math.min(index * scrollStep, maxScrollTop)
      );
      const offendersByKey = new Map<string, object>();

      for (const scrollTop of new Set(scrollPositions)) {
        await page.evaluate((top) => window.scrollTo({ behavior: "instant", top }), scrollTop);
        await page.evaluate(
          () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        );

        const viewportOffenders = await page.locator("body *").evaluateAll((elements) =>
          elements.flatMap((element) => {
            if (!(element instanceof HTMLElement)) return [];
            if (["NOSCRIPT", "SCRIPT", "STYLE", "TEMPLATE"].includes(element.tagName)) return [];

            const bounds = element.getBoundingClientRect();
            const isInViewport =
              bounds.width > 0 &&
              bounds.height > 0 &&
              bounds.bottom > 0 &&
              bounds.top < window.innerHeight &&
              bounds.right > 0 &&
              bounds.left < window.innerWidth;
            if (!isInViewport) return [];

            const text = [...element.childNodes]
              .filter((node) => node.nodeType === Node.TEXT_NODE)
              .map((node) => node.textContent?.trim() ?? "")
              .join(" ")
              .trim();
            if (!text) return [];

            const fontFamily = getComputedStyle(element).fontFamily;
            return fontFamily.includes("Noto Sans Arabic")
              ? []
              : [
                  {
                    className: element.className,
                    fontFamily,
                    tagName: element.tagName.toLowerCase(),
                    text: text.slice(0, 80)
                  }
                ];
          })
        );

        for (const offender of viewportOffenders) {
          offendersByKey.set(JSON.stringify(offender), offender);
        }
      }

      expect(
        [...offendersByKey.values()],
        `${path} has rendered text outside the Arabic font cascade`
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        ),
        `${path} overflows horizontally after applying the Arabic family`
      ).toBeLessThanOrEqual(1);
    }
  });
}

test("English typography remains locale-owned across Material window classes", async ({ page }) => {
  for (const width of materialWindowWidths) {
    await page.setViewportSize({ height: 900, width });

    for (const path of [`${englishPrefix}/`, `${englishPrefix}/features/project-task-management`]) {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.ok(), `${path} returned ${response?.status()}`).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");

      const bodyFont = await page
        .locator("body")
        .evaluate((body) => getComputedStyle(body).fontFamily);
      expect(bodyFont).not.toContain("Noto Sans Arabic");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        ),
        `${path} overflows horizontally at ${width}px`
      ).toBeLessThanOrEqual(1);
    }
  }
});
