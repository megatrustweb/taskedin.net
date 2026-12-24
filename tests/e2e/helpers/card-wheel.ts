import { expect, type Locator, type Page } from "@playwright/test";

export async function stageCardWheel(page: Page) {
  const wheel = page.locator('[data-feature-wheel-variant="immersive"]');
  // The server renders all tabs before the on-approach interaction is ready.
  await wheel.evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(wheel).toHaveAttribute("data-feature-wheel-ready", "true", { timeout: 25_000 });
  return wheel;
}

export async function expectWheelArtworkAndTitle(wheel: Locator, width: number) {
  const card = wheel
    .locator(
      width < 840
        ? ".features-wheel-compact-stack__item .features-wheel-card"
        : ".features-wheel-panel .features-wheel-card"
    )
    .first();
  const image = card.locator(".features-wheel-card__media img");
  await expect(image).toBeVisible();
  await expect(image).toHaveCSS("object-fit", "contain");
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const layout = await card.evaluate((element) => {
    const visual = element.querySelector<HTMLElement>(".features-wheel-card__visual")!;
    const img = visual.querySelector("img")!;
    const copy = element.querySelector<HTMLElement>(".features-wheel-card__copy")!;
    const title = copy.querySelector("h3")!;
    const style = getComputedStyle(copy);
    const space = copy.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return {
      width: img.offsetWidth / visual.clientWidth,
      height: img.offsetHeight / visual.clientHeight,
      titleGap: Math.abs(space - title.offsetWidth),
      titleOverflow: title.scrollWidth - title.clientWidth
    };
  });
  expect(layout.width).toBeGreaterThan(0.9);
  expect(layout.height).toBeGreaterThan(0.9);
  expect(layout.titleGap).toBeLessThanOrEqual(1);
  expect(layout.titleOverflow).toBeLessThanOrEqual(1);
}
