import { expect, type Locator } from "@playwright/test";

export async function expectUnframedCardIcon(slot: Locator) {
  const icon = slot.locator("svg, img").first();
  await expect(icon).toBeVisible();
  await expect(slot).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(slot).toHaveCSS("box-shadow", "none");
  await expect(slot).toHaveCSS("border-top-width", "0px");
  const bounds = await slot.boundingBox();
  const artwork = await icon.boundingBox();
  expect(bounds!.width).toBeGreaterThanOrEqual(34);
  expect(artwork!.width).toBeCloseTo(bounds!.width, 0);
  expect(artwork!.height).toBeCloseTo(bounds!.height, 0);
  const shadow = await slot.evaluate((node) => {
    const image = node.querySelector("svg, img")!;
    return [node, image].some((el) => getComputedStyle(el).filter.includes("drop-shadow"));
  });
  expect(shadow).toBe(true);
}
