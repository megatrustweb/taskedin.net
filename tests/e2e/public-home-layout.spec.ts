import { expect, test, type Locator } from "@playwright/test";

import { openPublicHome, publicHomeLanguages } from "./helpers/public-home";

async function expectWholeWords(labels: Locator) {
  expect(await labels.count()).toBeGreaterThan(0);
  const broken = await labels.evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const text = node.firstChild;
      if (!(text instanceof Text)) return [];
      const range = document.createRange();
      return [...text.data.matchAll(/\S+/g)].flatMap((match) => {
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        return range.getClientRects().length > 1 ? [match[0]] : [];
      });
    })
  );
  expect(broken).toEqual([]);
}

async function expectActiveSolution(tabs: Locator) {
  await expect(tabs.locator('.home-tabs__indicator[data-ready="true"]')).toHaveCount(1);
  await expect(tabs).toHaveAttribute("data-tab-transition", "idle");
  await expect
    .poll(() =>
      tabs.evaluate((element) => {
        const tab = element.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
        const line = element.querySelector(".home-tabs__indicator")!.getBoundingClientRect();
        return Math.max(Math.abs(tab.left - line.left), Math.abs(tab.right - line.right));
      })
    )
    .toBeLessThanOrEqual(1);

  const panels = tabs.locator(".home-tabs__panel");
  const visible = await panels.evaluateAll((elements) =>
    elements
      .filter((panel) => Number(getComputedStyle(panel).opacity) > 0)
      .map((panel) => panel.getAttribute("data-tab-panel-state"))
  );
  expect(visible).toEqual(["active"]);
  const active = tabs.locator('[data-tab-panel-state="active"]');
  const tags = await active.locator(".home-solution-panel__tags").boundingBox();
  const action = await active.locator(".home-solution-panel__copy > .cms-link").boundingBox();
  if (tags && action) expect(action.y - tags.y - tags.height).toBeGreaterThanOrEqual(12);
}

test("showcase reserves image space and stops its loading animation on reduced motion or load", async ({
  page
}) => {
  await openPublicHome(page, "ar", 390, 844);
  const picture = page.locator(
    '.home-showcase-rail [data-carousel-copy="1"][data-carousel-index="0"] .home-card__media picture'
  );
  await picture.scrollIntoViewIfNeeded();
  await expect(picture).toHaveAttribute("data-image-state", "ready");
  const source = await picture
    .locator("img")
    .evaluate((image: HTMLImageElement) => image.currentSrc);
  const animation = () => picture.evaluate((el) => getComputedStyle(el, "::before").animationName);
  const size = () => picture.evaluate((el) => [el.clientWidth, el.clientHeight]);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(source, async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toHaveAttribute("data-image-state", "loading");
    await expect.poll(animation).toBe("showcase-image-sweep");
    const reserved = await size();
    expect(reserved[1]).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animation).toBe("none");
    release();
    await expect(picture).toHaveAttribute("data-image-state", "ready");
    await expect(picture.locator("img")).toHaveCSS("opacity", "1");
    expect(await size()).toEqual(reserved);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(animation).toBe("none");
  } finally {
    release();
  }
});

for (const language of publicHomeLanguages) {
  test(`${language} wide showcase keeps its gutter, shadow and centered action after a slide`, async ({
    page
  }) => {
    await openPublicHome(page, language, 1920, 1080);
    const showcase = page.locator(".home-showcase-rail");
    const rail = showcase.locator("[data-carousel]");
    await rail.scrollIntoViewIfNeeded();
    await rail.hover();
    const checkPosition = async (index: number) => {
      const slide = rail.locator(`[data-carousel-copy="1"][data-carousel-index="${index}"]`);
      await expect(slide).toHaveAttribute("data-carousel-active", "true");
      await expect
        .poll(() =>
          slide.evaluate((node) => {
            const section = node.closest(".section-shell")!;
            const bounds = section.getBoundingClientRect();
            const style = getComputedStyle(section.querySelector(".section-shell__container")!);
            // The Image Carousel adds up to 32px beyond the shared page gutter at this width.
            const gutter = parseFloat(style.paddingInlineStart) + 32;
            const card = node.querySelector(".home-card")!.getBoundingClientRect();
            const track = node.parentElement!.getBoundingClientRect();
            const action = section
              .querySelector(".home-carousel__footer-action a")!
              .getBoundingClientRect();
            const rtl = style.direction === "rtl";
            return {
              aligned:
                Math.abs((rtl ? bounds.right - card.right : card.left - bounds.left) - gutter) <= 1,
              shadowSpace: (rtl ? track.right - card.right : card.left - track.left) >= 16,
              centered:
                Math.abs(action.left + action.width / 2 - bounds.left - bounds.width / 2) <= 1,
              overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
            };
          })
        )
        .toEqual({ aligned: true, shadowSpace: true, centered: true, overflow: false });
    };
    await checkPosition(0);
    await showcase.locator('[data-carousel-control="next"]').click();
    await checkPosition(1);
  });

  test(`${language} phone showcase prepares two images beyond the visible cards`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 844);
    const showcase = page.locator(".home-showcase-rail");
    const originals = showcase.locator('[data-carousel-copy="1"] .home-card__media img');
    const next = showcase.locator('[data-carousel-control="next"]');
    await next.focus();
    await showcase.locator("[data-carousel]").scrollIntoViewIfNeeded();
    await expect(originals.nth(3)).toHaveAttribute("loading", "eager");
    await expect(originals.nth(4)).toHaveAttribute("loading", "lazy");
    await next.click();
    await expect(originals.nth(4)).toHaveAttribute("loading", "eager");
    await expect(originals.nth(4).locator("..")).toHaveAttribute("data-image-state", "ready");
    await expect(originals.nth(5)).toHaveAttribute("loading", "lazy");
  });

  test(`${language} feature cards stay opaque and aligned through rapid scroll reversals`, async ({
    page
  }) => {
    await openPublicHome(page, language, 390, 844);
    const stack = page.locator("[data-feature-wheel-compact-stack]");
    await stack.evaluate((list) => list.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(stack).toBeVisible();
    const back = page.locator(".shell-scroll-top");
    await expect(back).toHaveAttribute("data-visible", "false");
    const cards = stack.locator("li[data-feature-wheel-stack-index]");
    await expect(cards).toHaveCount(9);
    const result = await stack.evaluate(async (list) => {
      const items = Array.from(
        list.querySelectorAll<HTMLElement>("[data-feature-wheel-stack-index]")
      );
      const heights = new Set(items.map((item) => item.offsetHeight));
      const offset = scrollY + list.getBoundingClientRect().top;
      const step = items[0]!.offsetHeight + parseFloat(getComputedStyle(list).rowGap);
      const issues = new Set<string>();
      for (const position of [0, 0.8, 2.2, 4.5, 6, 7.8, 8, 6.2, 3.1, 1, 0]) {
        window.scrollTo({ top: offset + position * step, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        for (const item of items) {
          const card = item.querySelector<HTMLElement>(".features-wheel-card")!;
          const link = card.querySelector("a");
          const visual = card.querySelector(".features-wheel-card__visual");
          if (!heights.has(item.offsetHeight)) issues.add("changed height");
          if (getComputedStyle(card).backgroundColor.startsWith("rgba("))
            issues.add("transparent card");
          if (card.scrollHeight > card.clientHeight + 1) issues.add("clipped content");
          if (
            link &&
            visual &&
            link.getBoundingClientRect().bottom > visual.getBoundingClientRect().top + 1
          )
            issues.add("overlapping action and media");
        }
      }
      return { issues: [...issues], heights: [...heights] };
    });
    expect(result.heights).toHaveLength(1);
    expect(result.issues).toEqual([]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(cards.first()).toHaveCSS("top", "0px");
    await expect(cards.first()).toHaveCSS("transform", "none");
  });

  for (const width of [390, 1440]) {
    test(`${language} Home tabs and labels at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: width === 390 ? "reduce" : "no-preference" });
      await openPublicHome(page, language, width, 844);
      const labels = page.locator(".home-integrations__node-label");
      await labels.first().scrollIntoViewIfNeeded();
      await expectWholeWords(labels);
      if (width >= 1200) {
        const collapsed = page.locator(
          '[data-capability-state="condensed"] .home-feature-card__label--condensed'
        );
        await collapsed.first().scrollIntoViewIfNeeded();
        await expectWholeWords(collapsed);
      }

      const tabs = page.locator(".home-tabs");
      await tabs.locator(".home-tabs__tab").first().scrollIntoViewIfNeeded();
      await expect(tabs).toHaveAttribute("data-tabs-enhanced", "true");
      await expectActiveSolution(tabs);
      const next = tabs.locator(".home-tabs__tab").nth(1);
      await next.click();
      await expect(next).toHaveAttribute("aria-selected", "true");
      await expectActiveSolution(tabs);
    });
  }

  test(`${language} Back to top yields to compact actions and works at the footer`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, language, 390, 844);
    const back = page.locator(".shell-scroll-top");
    const question = page.locator(".home-faq__question").first();
    await question.scrollIntoViewIfNeeded();
    const top = await back.evaluate((element) => (element as HTMLElement).offsetTop);
    await question.evaluate((element, y) => {
      window.scrollTo({
        behavior: "instant",
        top: scrollY + element.getBoundingClientRect().top - y
      });
    }, top);
    await expect(back).toHaveAttribute("data-visible", "false");
    await page.locator(".shell-footer-lower").scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          window.scrollTo({ behavior: "instant", top: document.documentElement.scrollHeight });
          await new Promise(requestAnimationFrame);
          return Math.abs(document.documentElement.scrollHeight - scrollY - innerHeight);
        })
      )
      .toBeLessThan(1);
    await expect(back).toHaveAttribute("data-visible", "true");
    await back.click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}
