import { expect, test, type Locator } from "@playwright/test";

import { openPublicAbout } from "./helpers/public-about";
import { openPublicFeatureDetail } from "./helpers/public-feature-detail";

async function verifyContinuousTrail(grid: Locator) {
  await grid.scrollIntoViewIfNeeded();
  const stroke = grid.locator(".running-border rect:first-child").first();
  await expect(stroke).toHaveCSS("animation-name", "running-border-trace");
  // Sample a quarter cycle. Discrete interpolation has identical visual start and
  // end positions, even though the browser reports a running animation.
  const travelled = await stroke.evaluate((rect) => {
    const animation = rect.getAnimations()[0]!;
    const sample = (time: number) => {
      animation.currentTime = time;
      return Number.parseFloat(getComputedStyle(rect).strokeDashoffset);
    };
    animation.pause();
    const distance = sample(0) - sample(Number(animation.effect!.getTiming().duration) / 4);
    animation.play();
    return distance;
  });
  expect(travelled).toBeCloseTo(25);
}

async function checkRows(grid: Locator, counts: number[]) {
  const result = await grid.evaluate((grid, counts) => {
    const preview = grid.cloneNode(false) as HTMLElement;
    const first = grid.firstElementChild!;
    grid.after(preview);
    try {
      return counts.map((count) => {
        preview.replaceChildren(...Array.from({ length: count }, () => first.cloneNode(true)));
        const rows = new Map<number, DOMRect[]>();
        for (const item of preview.children) {
          const rect = item.getBoundingClientRect();
          const line = Math.round(rect.top);
          rows.set(line, [...(rows.get(line) ?? []), rect]);
        }
        const frame = preview.getBoundingClientRect();
        return {
          centered: [...rows.values()].every((items) => {
            const left = Math.min(...items.map((i) => i.left));
            const right = Math.max(...items.map((i) => i.right));
            return Math.abs(left + right - frame.left - frame.right) < 2;
          }),
          rows: [...rows.values()].map((items) => items.length)
        };
      });
    } finally {
      preview.remove();
    }
  }, counts);
  expect(result.every((r) => r.centered)).toBe(true);
  return result;
}

for (const language of ["en", "ar"] as const) {
  test(`${language} mobile card trails pause away from the screen and resume on return`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPublicFeatureDetail(page, language, "project-task-management", 390, 640);
    const grid = page.locator(".feature-detail-problem-grid");
    const stroke = grid.locator(".running-border rect").first();
    await expect(grid).toHaveAttribute("data-border-loop", "paused");
    await expect(stroke).toHaveCSS("animation-play-state", "paused");
    for (let visit = 0; visit < 2; visit++) {
      await grid.evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
      await expect(grid).toHaveAttribute("data-border-loop", "running");
      await expect(stroke).toHaveCSS("animation-play-state", "running");
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect(grid).toHaveAttribute("data-border-loop", "paused");
      await expect(stroke).toHaveCSS("animation-play-state", "paused");
    }
  });

  test(
    language + " alternates card counts and centers incomplete gallery rows",
    async ({ page }) => {
      await openPublicFeatureDetail(page, language, "project-task-management", 1440);
      const grid = page.locator(".feature-detail-problem-grid");
      await verifyContinuousTrail(grid);
      const counts = Array.from({ length: 12 }, (_, i) => i + 1);
      const rows = await checkRows(grid, counts);
      expect(rows.at(-1)?.rows).toEqual([2, 3, 2, 3, 2]);
      await checkRows(page.locator(".feature-detail-media-grid"), counts);
    }
  );

  test(
    language +
      " centers leftover icons and opens the incoming capability before either arrow moves the rail",
    async ({ page }) => {
      await openPublicAbout(page, language, 1440);
      const grid = page.locator(".about-cards--aboutPrinciples .about-card-grid");
      await verifyContinuousTrail(grid);
      await checkRows(grid, [4, 5, 7, 8]);
      const rail = page.locator(".about-capabilities");
      await rail.scrollIntoViewIfNeeded();
      await expect(rail).toHaveAttribute("data-loop", "true");
      const track = rail.locator(".about-capabilities__track");
      for (const target of [1, 0]) {
        const button = rail.locator(".about-capabilities__controls button").nth(target);
        await button.hover();
        const order = await button.evaluate((el, target) => {
          const section = el.closest(".about-capabilities")!;
          const track = section.querySelector(".about-capabilities__track")!;
          const originals = track.querySelectorAll<HTMLDetailsElement>(
            '[role="listitem"] > details'
          );
          const before = track.scrollLeft;
          const frames: string[] = [];
          return new Promise<string[]>((resolve) => {
            const observer = new MutationObserver(() => {
              const incoming = originals[target]?.open;
              const current = originals[1 - target]?.open;
              if (!incoming) return;
              if (current && track.scrollLeft === before) frames.push("open");
              if (!current) frames.push("close");
            });
            function finish() {
              observer.disconnect();
              track.removeEventListener("scroll", finish);
              window.clearTimeout(timer);
              resolve([...new Set(frames)]);
            }
            const timer = window.setTimeout(finish, 3000);
            observer.observe(section, {
              subtree: true,
              attributes: true,
              attributeFilter: ["open"]
            });
            track.addEventListener("scroll", finish);
            (el as HTMLButtonElement).click();
          });
        }, target);
        expect(order).toEqual(["open", "close"]);
        await expect(track).toHaveAttribute("data-active-index", String(target));
      }
    }
  );
}
