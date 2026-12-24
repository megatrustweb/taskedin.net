import { expect, test } from "@playwright/test";
import { openPublicHome } from "./helpers/public-home";

for (const [language, width] of [
  ["ar", 390],
  ["en", 1440]
] as const) {
  test(`${language} Wide Device View opens only while pinned and reverses with scrolling`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPublicHome(page, language, width, 900);
    const track = page.locator(".store-scroll-track").first();
    const panel = track.locator(":scope > .section-shell");
    const mask = panel.locator(".section-scroll-mask");
    const mark = panel.locator(".section-scroll-mask__mark");
    const logoClearsTitle = () =>
      mark.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          el.parentElement!.querySelector("h2")!.getBoundingClientRect().top
      );
    await expect(panel).toHaveCSS("position", "sticky");
    const inset = await panel.evaluate((el) => parseFloat(getComputedStyle(el).top));
    const move = async (fraction: number) => {
      await track.evaluate((element, fraction) => {
        window.scrollBy({
          top:
            element.getBoundingClientRect().top -
            parseFloat(getComputedStyle(element.firstElementChild!).top) +
            element.firstElementChild!.clientHeight * fraction,
          behavior: "instant"
        });
      }, fraction);
    };
    const top = () => panel.evaluate((el) => el.getBoundingClientRect().top);
    const opening = () =>
      mask.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--section-opening")));
    await move(-0.45);
    await expect.poll(top).toBeGreaterThan(0);
    await expect.poll(opening).toBeLessThan(1);
    await move(0.36);
    await expect.poll(top).toBeCloseTo(inset, 0);
    await expect.poll(opening).toBeGreaterThan(30);
    expect(await opening()).toBeLessThan(100);
    await expect.poll(logoClearsTitle).toBeTruthy();
    await move(0.84);
    await expect.poll(top).toBeCloseTo(inset, 0);
    await expect(mask).toHaveCSS("opacity", "0");
    await expect(mask).toHaveCSS("mask-image", /radial-gradient\((?!circle)/);
    const art = panel.locator(".home-app-layout__media img").first();
    await expect
      .poll(() =>
        art.evaluate((img) =>
          Math.abs(
            img.closest(".section-shell")!.getBoundingClientRect().bottom -
              img.getBoundingClientRect().bottom
          )
        )
      )
      .toBeLessThanOrEqual(1);
    if (width < 600) {
      const intro = panel.locator(".home-store-download__intro");
      expect(
        await intro.evaluate((el) => el.getBoundingClientRect().top / innerHeight)
      ).toBeLessThan(0.48);
    }
    await expect(mark).toBeVisible();
    await expect(panel.locator(".home-store-falling-rays")).toHaveAttribute(
      "data-falling-rays-state",
      "running"
    );
    await expect(mask.locator(".section-scroll-mask__sky i")).toHaveCount(3);
    await expect(mark.locator(":scope > *")).toHaveCSS("filter", /drop-shadow/);
    await expect.poll(logoClearsTitle).toBeTruthy();
    await move(1.4);
    await expect.poll(top).toBeLessThan(0);
    await move(0.2);
    await expect.poll(opening).toBeLessThan(50);
    await track.evaluate((el) =>
      el
        .querySelectorAll(".section-scroll-mask,.section-scroll-mask__mark")
        .forEach((item) => item.setAttribute("data-reverse", "true"))
    );
    await move(0);
    await expect(mask).toHaveCSS("opacity", "0");
    await move(0.84);
    await expect(mask).toHaveCSS("opacity", "1");
    await expect(mark).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(track).toHaveCSS("display", "contents");
    await expect(mask).toBeHidden();
  });
}
