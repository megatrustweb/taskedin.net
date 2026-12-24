import { expect, test } from "@playwright/test";
import { adminBaseUrl } from "./helpers/admin-auth";

test("staff loading dots stay on the centerline of each ring", async ({ page }) => {
  let resume = () => {};
  const wait = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/api/v1/auth/session", async (route) => {
    await wait;
    await route.continue();
  });
  try {
    await page.goto(adminBaseUrl() + "/dashboard", { waitUntil: "domcontentloaded" });
    const rings = page
      .locator(".staff-session-loader [aria-hidden=true] > span")
      .first()
      .locator("..")
      .locator(":scope > span:not(:has(img))");
    await expect(rings).toHaveCount(2);
    for (const width of [320, 390, 720, 1024, 1440, 1728]) {
      await page.setViewportSize({ width, height: 760 });
      for (const ring of await rings.all()) {
        const geometry = await ring.evaluate((el) => {
          const dot = getComputedStyle(el, "::after");
          const matrix = new DOMMatrixReadOnly(dot.transform);
          const outer = getComputedStyle(el);
          const border = parseFloat(outer.borderTopWidth);
          return {
            width: el.offsetWidth,
            height: el.offsetHeight,
            x: parseFloat(dot.left) + parseFloat(dot.width) / 2 + matrix.m41 + border,
            y: parseFloat(dot.top) + parseFloat(dot.height) / 2 + matrix.m42 + border,
            motion: outer.animationName
          };
        });
        expect(geometry.width).toBe(geometry.height);
        expect(geometry.x).toBeCloseTo(geometry.width / 2, 1);
        expect(geometry.y).toBeCloseTo(0.5, 1);
        expect(geometry.motion).not.toBe("none");
      }
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(rings.first()).toHaveCSS("animation-name", "none");
  } finally {
    resume();
  }
});
