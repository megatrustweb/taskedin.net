import { expect, test, type Locator } from "@playwright/test";
import { expectPlanModes, expectQuoteDialog, settlePricingControl } from "./helpers/public-pricing";

import { choosePublicColorScheme } from "./helpers/public-color-scheme";
import { hasLocalizedFeatureRoutes } from "./helpers/public-feature-detail";

import {
  expectBreakpointNavigation,
  expectCmsActionSafety,
  expectCompletePublicHomeComposition,
  expectHeroMediaWithinSection,
  expectPublicColorSchemeControl,
  expectNoHorizontalOverflow,
  expectNoUnsafePublicCtas,
  expectShowcaseControlsWithinViewport,
  expectStableMediaDimensions,
  expectVisibleElementsDoNotOverlap,
  homeDirection,
  homePath,
  openPublicHome,
  publicHomeLanguages,
  publicHomeWidths
} from "./helpers/public-home";
import { publishedHome, publishedWheelCount } from "./helpers/published-page";
import { expectWheelArtworkAndTitle, stageCardWheel } from "./helpers/card-wheel";

const storeFallingRayCounts = new Map([
  [390, "11"],
  [768, "13"],
  [1024, "15"],
  [1440, "17"],
  [1728, "19"]
]);

async function expectAlignedCarouselSlide(target: Locator) {
  await expect
    .poll(() =>
      target.evaluate((slide) => {
        const railBox = slide.parentElement!.getBoundingClientRect();
        const slideBox = slide.getBoundingClientRect();
        const centered =
          slide.closest<HTMLElement>(".home-carousel")?.dataset.carouselAlignment === "center";
        const style = getComputedStyle(slide.parentElement!);
        const rtl = style.direction === "rtl";
        const inset = parseFloat(style.scrollPaddingInlineStart) || 0;
        return Math.abs(
          centered
            ? slideBox.left + slideBox.width / 2 - (railBox.left + railBox.width / 2)
            : rtl
              ? slideBox.right - (railBox.right - inset)
              : slideBox.left - (railBox.left + inset)
        );
      })
    )
    .toBeLessThanOrEqual(3);
}

async function canvasSnapshot(canvas: Locator) {
  return canvas.evaluate((node) => {
    const target = node as HTMLCanvasElement;
    const context = target.getContext("2d");
    if (!context) return { fingerprint: "", opacityFingerprint: "", paintedSamples: 0 };
    const pixels = context.getImageData(0, 0, target.width, target.height).data;
    let hash = 2_166_136_261;
    let opacityHash = 2_166_136_261;
    let paintedSamples = 0;
    for (let index = 3; index < pixels.length; index += 16) {
      if (pixels[index] > 0) paintedSamples += 1;
      // Chrome may round translucent RGB values differently across identical canvas reads.
      // The pulse moves by changing opacity, so check that channel independently.
      opacityHash = Math.imul(opacityHash ^ pixels[index], 16_777_619);
      hash ^= pixels[index - 3] ?? 0;
      hash = Math.imul(hash, 16_777_619);
      hash ^= pixels[index - 2] ?? 0;
      hash = Math.imul(hash, 16_777_619);
      hash ^= pixels[index - 1] ?? 0;
      hash = Math.imul(hash, 16_777_619);
      hash ^= pixels[index] ?? 0;
      hash = Math.imul(hash, 16_777_619);
    }
    return {
      fingerprint: `${hash >>> 0}:${target.width}x${target.height}`,
      opacityFingerprint: `${opacityHash >>> 0}:${target.width}x${target.height}`,
      paintedSamples
    };
  });
}

test.describe("responsive bilingual public Home", () => {
  for (const language of publicHomeLanguages) {
    for (const width of publicHomeWidths) {
      test(`${language} at ${width}px keeps the complete CMS composition usable`, async ({
        page
      }) => {
        await openPublicHome(page, language, width);

        await expect(page.locator("header.shell-header")).toBeVisible();
        await expect(page.locator("main.site-main")).toBeVisible();
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expectCompletePublicHomeComposition(page);
        await expectBreakpointNavigation(page, width);
        await expectCmsActionSafety(page, language);
        await expectPublicColorSchemeControl(page);
        await expectStableMediaDimensions(page);
        await expectHeroMediaWithinSection(page);
        await expectShowcaseControlsWithinViewport(page);
        await expectNoHorizontalOverflow(page);
        const storeSection = page.locator(".home-section--app_store_links--storeDownload");
        const fallingRays = storeSection.locator(".home-store-falling-rays");
        await storeSection.scrollIntoViewIfNeeded();
        await expect(fallingRays).toHaveAttribute(
          "data-falling-rays-count",
          storeFallingRayCounts.get(width)!
        );
        await expect(fallingRays).toHaveAttribute(
          "data-falling-rays-state",
          width < 600 ? "disabled" : "running"
        );
        await expect(storeSection.locator(".home-hero__sine-grid")).toHaveCount(0);
      });
    }
  }
});

test("balanced public mouse-wheel scrolling loads on mouse intent and advances across animation frames", async ({
  page
}) => {
  await openPublicHome(page, "en", 1440);

  await expect(page.locator('[data-smooth-scroll-controller="balanced"]')).toHaveCount(1);
  await expect(page.locator("html")).not.toHaveAttribute("data-smooth-scroll", "enhanced");
  await page.mouse.move(24, 24);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.smoothScroll ?? "missing"))
    .toBe("enhanced");

  const positions = await page.evaluate(async () => {
    window.scrollTo({ behavior: "auto", top: 0 });
    const samples: number[] = [];
    const completed = new Promise<number[]>((resolve) => {
      const sample = () => {
        samples.push(window.scrollY);
        if (samples.length >= 24) {
          resolve(samples);
          return;
        }
        window.requestAnimationFrame(sample);
      };
      window.requestAnimationFrame(sample);
    });

    window.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaMode: WheelEvent.DOM_DELTA_LINE,
        deltaY: 6
      })
    );

    return completed;
  });
  const roundedPositions = positions.map((position) => Math.round(position));

  expect(new Set(roundedPositions).size).toBeGreaterThan(2);
  expect(positions.at(-1)).toBeGreaterThan(positions[0] ?? 0);
});

test.describe("Store Download Falling Rays", () => {
  test(
    "prepares one stable canvas before entry, animates in view, and pauses off-screen",
    { tag: "@production-motion" },
    async ({ page }) => {
      await openPublicHome(page, "en", 1024);
      const rays = page.locator(".home-store-falling-rays");

      await page.evaluate(() => {
        Object.assign(window, {
          __taskedinFallingRaysCanvas: document.querySelector(".home-store-falling-rays")
        });
      });
      const storeSection = page.locator(".home-section--app_store_links--storeDownload");
      await storeSection.evaluate((node) => {
        const offset = window.innerHeight + 350 - node.getBoundingClientRect().top;
        node.style.transform = `translateY(${offset}px)`;
      });
      await expect(rays).toHaveAttribute("data-falling-rays-load-state", "loaded", {
        timeout: 7_500
      });
      await expect(rays).toHaveAttribute("data-falling-rays-ready", "true");
      await storeSection.evaluate((node) => node.style.removeProperty("transform"));
      const preparedSize = await rays.evaluate((node) => {
        const canvas = node as HTMLCanvasElement;
        return { height: canvas.height, width: canvas.width };
      });
      expect(preparedSize.width).toBeGreaterThan(300);
      expect(preparedSize.height).toBeGreaterThan(150);

      await page.evaluate(() => {
        const probe = window as typeof window & {
          __taskedinFallingRaysFrameGaps?: number[];
          __taskedinFallingRaysFrameProbeActive?: boolean;
        };
        probe.__taskedinFallingRaysFrameGaps = [];
        probe.__taskedinFallingRaysFrameProbeActive = true;
        let previous = performance.now();
        const sample = (time: number) => {
          probe.__taskedinFallingRaysFrameGaps?.push(time - previous);
          previous = time;
          if (probe.__taskedinFallingRaysFrameProbeActive) window.requestAnimationFrame(sample);
        };
        window.requestAnimationFrame(sample);
      });
      await rays.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      const scrollFrameProbe = await page.evaluate(() => {
        const probe = window as typeof window & {
          __taskedinFallingRaysFrameGaps?: number[];
          __taskedinFallingRaysFrameProbeActive?: boolean;
        };
        probe.__taskedinFallingRaysFrameProbeActive = false;
        const gaps = probe.__taskedinFallingRaysFrameGaps ?? [];
        return { count: gaps.length, maxGapMs: Math.max(...gaps) };
      });
      expect(scrollFrameProbe.count).toBeGreaterThan(0);
      expect(Number.isFinite(scrollFrameProbe.maxGapMs)).toBe(true);
      expect(scrollFrameProbe.maxGapMs).toBeLessThan(300);
      await expect(rays).toHaveAttribute("data-falling-rays-state", "running");
      expect(
        await page.evaluate(
          () =>
            (window as typeof window & { __taskedinFallingRaysCanvas?: Element })
              .__taskedinFallingRaysCanvas === document.querySelector(".home-store-falling-rays")
        )
      ).toBe(true);
      expect(
        await rays.evaluate((node) => {
          const canvas = node as HTMLCanvasElement;
          return { height: canvas.height, width: canvas.width };
        })
      ).toEqual(preparedSize);

      const firstRunningFrame = await canvasSnapshot(rays);
      await page.waitForTimeout(180);
      const secondRunningFrame = await canvasSnapshot(rays);
      expect(firstRunningFrame.paintedSamples).toBeGreaterThan(0);
      expect(secondRunningFrame.opacityFingerprint).not.toBe(firstRunningFrame.opacityFingerprint);

      await rays.evaluate((node) => {
        node.style.transform = "translateY(1100px)";
      });
      await expect(rays).toHaveAttribute("data-falling-rays-state", "paused");
      await rays.evaluate((node) => node.style.removeProperty("transform"));
      await expect(rays).toHaveAttribute("data-falling-rays-state", "running");

      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(rays).toHaveAttribute("data-falling-rays-state", "paused");
      const firstPausedFrame = await canvasSnapshot(rays);
      await page.waitForTimeout(180);
      const secondPausedFrame = await canvasSnapshot(rays);
      expect(secondPausedFrame.opacityFingerprint).toBe(firstPausedFrame.opacityFingerprint);
    }
  );

  test("offscreen Falling Rays stays deferred through browser idle", async ({ page }) => {
    await openPublicHome(page, "en", 1024);
    const rays = page.locator(".home-store-falling-rays");
    await expect(rays).toHaveAttribute("data-falling-rays-load-state", "deferred");
    await page.waitForTimeout(2_000);
    await expect(rays).toHaveAttribute("data-falling-rays-load-state", "deferred");
  });

  test("400px viewport preloading works without a browser-idle callback", async ({ page }) => {
    await page.addInitScript(() => {
      let nextHandle = 0;
      const timers = new Map<number, number>();
      Object.defineProperty(window, "requestIdleCallback", {
        configurable: true,
        value: (callback: IdleRequestCallback) => {
          nextHandle += 1;
          timers.set(
            nextHandle,
            window.setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 0 }), 60_000)
          );
          return nextHandle;
        }
      });
      Object.defineProperty(window, "cancelIdleCallback", {
        configurable: true,
        value: (handle: number) => {
          window.clearTimeout(timers.get(handle));
          timers.delete(handle);
        }
      });
    });
    await openPublicHome(page, "en", 1024);
    const rays = page.locator(".home-store-falling-rays");
    const storeSection = page.locator(".home-section--app_store_links--storeDownload");

    await expect(rays).toHaveAttribute("data-falling-rays-load-state", "deferred");
    await page.evaluate(() => window.dispatchEvent(new Event("scroll")));
    await storeSection.evaluate((node) => {
      const offset = window.innerHeight + 350 - node.getBoundingClientRect().top;
      node.style.transform = `translateY(${offset}px)`;
    });
    await expect(rays).toHaveAttribute("data-falling-rays-load-state", "loaded");
    await expect(rays).toHaveAttribute("data-falling-rays-ready", "true");
    await storeSection.evaluate((node) => node.style.removeProperty("transform"));
  });

  test("reduced motion keeps a static frame and repaints it for Dark mode", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicHome(page, "en", 1024);
    const rays = page.locator(".home-store-falling-rays");
    await rays.scrollIntoViewIfNeeded();

    await expect(rays).toHaveAttribute("data-falling-rays-load-state", "loaded");
    await expect(rays).toHaveAttribute("data-falling-rays-count", "15");
    await expect(rays).toHaveAttribute("data-falling-rays-state", "disabled");
    const lightFrame = await canvasSnapshot(rays);
    await page.waitForTimeout(180);
    const settledFrame = await canvasSnapshot(rays);
    expect(settledFrame.paintedSamples).toBeGreaterThan(0);
    expect(settledFrame.opacityFingerprint).toBe(lightFrame.opacityFingerprint);

    await choosePublicColorScheme(page, "dark");
    await expect
      .poll(async () => (await canvasSnapshot(rays)).fingerprint)
      .not.toBe(settledFrame.fingerprint);
    expect((await canvasSnapshot(rays)).paintedSamples).toBeGreaterThan(0);
  });
});

test.describe("expanded Header navigation", () => {
  for (const language of publicHomeLanguages) {
    for (const width of [840, 1024] as const) {
      test(`${language} Header uses full navigation without overflow at ${width}px`, async ({
        page
      }) => {
        await openPublicHome(page, language, width);
        await expectBreakpointNavigation(page, width);
        await expectNoHorizontalOverflow(page);
      });
    }
  }
});

test.describe("public Home interactions", () => {
  for (const language of publicHomeLanguages) {
    test(`${language} dismissed marketing banner never becomes visible during hydration`, async ({
      page
    }) => {
      await page.addInitScript(() => {
        window.sessionStorage.setItem("taskedin.marketing-banner.dismissed", "true");
      });
      await openPublicHome(page, language, 1200);
      const banner = page.locator(".shell-marketing-banner");
      await expect(banner).toBeHidden();
      await page.waitForTimeout(250);
      await expect(banner).toBeHidden();
    });

    test(`${language} eligible marketing banner reveals, scrolls, and dismisses`, async ({
      page
    }) => {
      await page.addInitScript(() => {
        window.sessionStorage.removeItem("taskedin.marketing-banner.dismissed");
      });
      await openPublicHome(page, language, 1200);
      const header = page.locator("header.shell-header");
      const banner = page.locator(".shell-marketing-banner");
      await expect(banner).toBeVisible();
      await expect(banner).toHaveCSS("font-size", "15px");

      const height = await header.evaluate((element: HTMLElement) => element.offsetHeight);
      for (const top of [1, 16, height - 1]) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
        await expect(header).toHaveAttribute("data-scroll-state", "top");
        await expect
          .poll(() =>
            header.evaluate((element) => {
              const bottom = element.getBoundingClientRect().bottom;
              return [
                Math.round(bottom),
                Math.round(document.querySelector("main")!.getBoundingClientRect().top)
              ];
            })
          )
          .toEqual([height - top, height - top]);
      }

      await page.evaluate(() => window.scrollTo(0, 900));
      await expect(header).toHaveAttribute("data-scroll-state", "hidden");
      await page.evaluate(() => window.scrollTo(0, 760));
      await expect(header).toHaveAttribute("data-scroll-state", "nav");
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(header).toHaveAttribute("data-scroll-state", "top");

      await banner.locator(".shell-marketing-banner__close").click();
      await expect(banner).toBeHidden();
      expect(
        await page.evaluate(() =>
          window.sessionStorage.getItem("taskedin.marketing-banner.dismissed")
        )
      ).toBe("true");
    });

    test(`${language} header icon tooltips dismiss after pointer selection and work with keyboard focus`, async ({
      page
    }) => {
      await openPublicHome(page, language, 1200);
      const languageTool = page.locator(".shell-header-tool--language");
      const languageTooltip = page.locator("#shell-language-tooltip");
      const appearanceTool = page.locator(".shell-header-tool--appearance");
      const appearanceButton = appearanceTool.locator("[data-public-color-scheme-trigger]");
      const appearanceTooltip = page.locator("#shell-appearance-tooltip");

      await expect(languageTooltip).toBeHidden();
      await languageTool.hover();
      await expect(languageTooltip).toBeVisible();
      await page.mouse.move(0, 900);
      await languageTool.locator("a").focus();
      await expect(languageTooltip).toBeVisible();
      await expect(languageTool.locator("a")).toHaveAttribute(
        "aria-describedby",
        "shell-language-tooltip"
      );

      await appearanceTool.hover();
      await expect(appearanceTooltip).toBeVisible();
      await appearanceButton.click();
      await page.locator('[data-public-color-scheme-option="light"]').click();
      await page.mouse.move(0, 900);
      await expect(appearanceTooltip).toBeHidden();

      await appearanceButton.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await expect(appearanceButton).toBeFocused();
      await expect(appearanceTooltip).toBeVisible();
      await expect(appearanceButton).not.toHaveAttribute("aria-disabled", "true");
      await expect(appearanceButton).toHaveAttribute(
        "aria-describedby",
        "shell-appearance-tooltip"
      );
    });
  }

  test("Our Features and Use Cases remain separate CMS sections", async ({ page }) => {
    await openPublicHome(page, "en", 1200);

    const features = page.locator(".home-showcase-rail");
    const useCases = page.locator(".home-use-cases-rail");

    await expect(features).toContainText("OUR FEATURES");
    await expect(features).not.toContainText("USE CASES");
    await expect(useCases).toContainText("USE CASES");
    await expect(useCases).not.toContainText("OUR FEATURES");
  });

  test("Home pricing keeps plan actions and viewport stable", async ({ page }) => {
    await openPublicHome(page, "en", 1440, 900);
    const pricing = page.locator(".home-pricing");
    const { cards, toggle, quotes, priced, hasPrices } = await expectPlanModes(pricing);
    const control = hasPrices
      ? toggle.locator("button").first()
      : quotes.last().locator('button[aria-haspopup="dialog"]');
    await settlePricingControl(control);
    const before = {
      amounts: await priced
        .locator(".pricing-price-counter")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-pricing-amount"))),
      heights: await cards.evaluateAll((nodes) =>
        nodes.map((node) => Math.round(node.getBoundingClientRect().height))
      ),
      scrollY: await page.evaluate(() => window.scrollY),
      controlTop: await control.evaluate((element) => element.getBoundingClientRect().top)
    };

    if (hasPrices) {
      await control.click();
      await expect(toggle).toHaveAttribute("data-period", "monthly");
    } else {
      await expectQuoteDialog(page, quotes.last());
    }
    await page.waitForTimeout(500);

    const after = {
      amounts: await priced
        .locator(".pricing-price-counter")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-pricing-amount"))),
      heights: await cards.evaluateAll((nodes) =>
        nodes.map((node) => Math.round(node.getBoundingClientRect().height))
      ),
      scrollY: await page.evaluate(() => window.scrollY),
      controlTop: await control.evaluate((element) => element.getBoundingClientRect().top)
    };
    if (hasPrices) expect(after.amounts).not.toEqual(before.amounts);
    expect(after.heights).toEqual(before.heights);
    expect(Math.abs(after.scrollY - before.scrollY)).toBeLessThanOrEqual(1);
    expect(Math.abs(after.controlTop - before.controlTop)).toBeLessThanOrEqual(1);
    await expect(cards.first().locator(":scope > .cms-link")).toBeVisible();
    if (hasPrices)
      expect(
        await priced
          .first()
          .evaluate((card) => card.lastElementChild?.classList.contains("cms-link"))
      ).toBe(true);
  });

  for (const language of publicHomeLanguages) {
    test(`${language} Features Wheel V2 advances one card for each arrow-key press`, async ({
      page
    }) => {
      await openPublicHome(page, language, 1440, 900);
      const immersive = await stageCardWheel(page);

      await immersive.evaluate((element) => {
        const stageTop = window.scrollY + element.getBoundingClientRect().top;
        window.scrollTo({ behavior: "instant", top: stageTop + 120 });
      });
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });

      await expect(immersive).toHaveAttribute("data-feature-wheel-sticky-state", "active");
      await expect(immersive.getByRole("tab").first()).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowDown");
      await expect(immersive.getByRole("tab").nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(immersive.getByRole("tab").nth(1)).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(immersive.getByRole("tab").nth(2)).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowUp");
      await expect(immersive.getByRole("tab").nth(1)).toHaveAttribute("aria-selected", "true");

      await immersive.evaluate((element) => {
        const stageTop = window.scrollY + element.getBoundingClientRect().top;
        window.scrollTo({
          behavior: "auto",
          top: stageTop + element.getBoundingClientRect().height + 300
        });
      });
      await expect(immersive).toHaveAttribute("data-feature-wheel-sticky-state", "after");
      await expect(immersive.getByRole("tab").last()).toHaveAttribute("aria-selected", "true");
      await expect(page.locator("body")).toBeFocused();

      await page.keyboard.press("ArrowUp");
      await expect(immersive).toHaveAttribute("data-feature-wheel-sticky-state", "after");
      await expect(immersive.getByRole("tab").last()).toHaveAttribute("aria-selected", "true");
    });
  }

  for (const language of publicHomeLanguages) {
    test(`${language} Features Wheel V2 renders its CMS dataset in the full-width layout`, async ({
      page
    }) => {
      await openPublicHome(page, language, 1440, 900);
      const immersive = await stageCardWheel(page);
      const count = publishedWheelCount((await publishedHome(page, language)).home);

      await expect(immersive).toContainText(
        language === "ar" ? "استكشف المميزات" : "EXPLORE FEATURES"
      );
      await expect(immersive).toHaveAttribute("data-feature-wheel-version", "v2");
      await expect(immersive.getByRole("tab")).toHaveCount(count);
      await expect(immersive.getByRole("tab", { selected: true })).toHaveCount(1);
      await expect(immersive.locator(".features-wheel-layout__heading h2")).toBeVisible();
      await expect(
        immersive.locator(".features-wheel-layout__heading .cms-section-heading__description")
      ).toHaveCount(0);

      const geometry = await immersive.evaluate((element) => {
        const header = document.querySelector<HTMLElement>("[data-site-header]");
        const headerBox = header?.getBoundingClientRect();
        const visibleHeader = headerBox
          ? Math.max(0, Math.min(window.innerHeight, headerBox.bottom) - Math.max(0, headerBox.top))
          : 0;
        const viewport = element.querySelector<HTMLElement>(".features-wheel-layout__viewport")!;
        const body = element.querySelector<HTMLElement>(".features-wheel-layout__body")!;
        const wheel = element.querySelector<HTMLElement>(".features-option-wheel__frame")!;
        const panel = element.querySelector<HTMLElement>(".features-wheel-panel")!;
        const copy = panel.querySelector<HTMLElement>(".features-wheel-card__copy")!;
        const visual = panel.querySelector<HTMLElement>(".features-wheel-card__visual")!;
        return {
          cardDirection: getComputedStyle(copy).direction,
          columns: getComputedStyle(body).gridTemplateColumns.split(" ").filter(Boolean).length,
          copyX: copy.getBoundingClientRect().x,
          panelWidth: panel.getBoundingClientRect().width,
          panelX: panel.getBoundingClientRect().x,
          stageHeight: element.getBoundingClientRect().height,
          stickyPosition: getComputedStyle(viewport).position,
          visualX: visual.getBoundingClientRect().x,
          visibleHeader,
          viewportHeight: viewport.getBoundingClientRect().height,
          wheelX: wheel.getBoundingClientRect().x
        };
      });
      expect(geometry.columns).toBe(2);
      expect(geometry.stageHeight).toBeGreaterThan(900 * 3);
      expect(geometry.stickyPosition).toBe("sticky");
      expect(geometry.viewportHeight).toBeGreaterThanOrEqual(900 - geometry.visibleHeader - 1);
      if (language === "ar") {
        expect(geometry.wheelX).toBeGreaterThan(geometry.panelX);
        expect(geometry.visualX).toBeLessThan(geometry.copyX);
        expect(geometry.cardDirection).toBe("rtl");
      } else {
        expect(geometry.wheelX).toBeLessThan(geometry.panelX);
        expect(geometry.visualX).toBeGreaterThan(geometry.copyX);
        expect(geometry.cardDirection).toBe("ltr");
      }
      expect(geometry.panelWidth).toBeLessThan(1440 * 0.62);

      const scrollImmersiveTo = async (progress: number) => {
        await expect
          .poll(async () => {
            await immersive.evaluate((element, targetProgress) => {
              const bounds = element.getBoundingClientRect();
              const stageTop = window.scrollY + bounds.top;
              const scrollRange = bounds.height - window.innerHeight;
              // Place the probe exactly. A CSS smooth scroll can still be moving when the
              // tab changes and shift the subsequent two-pixel release check.
              window.scrollTo({
                behavior: "instant",
                top: stageTop + scrollRange * targetProgress
              });
            }, progress);
            await page.waitForTimeout(50);
            return immersive.getAttribute("data-feature-wheel-sticky-state");
          })
          .toBe("active");
      };

      await scrollImmersiveTo(0);
      await expect(immersive.getByRole("tab").first()).toHaveAttribute("aria-selected", "true");
      // The first and last cards each hold for one extra scroll step.
      const middle = Math.floor(count / 2);
      const earlier = Math.floor(middle / 2);
      await scrollImmersiveTo((middle + 1) / (count + 1));
      await expect(immersive.getByRole("tab").nth(middle)).toHaveAttribute("aria-selected", "true");
      await expect(immersive.getByRole("tabpanel")).toHaveAttribute(
        "data-transition-direction",
        "down"
      );
      await expect
        .poll(() =>
          immersive.getByRole("tabpanel").evaluate((element) => ({
            animationName: getComputedStyle(element).animationName,
            enterOffset: getComputedStyle(element)
              .getPropertyValue("--features-wheel-v2-panel-enter-y")
              .trim()
          }))
        )
        .toEqual({ animationName: "features-wheel-v2-panel-reveal", enterOffset: "28px" });

      await scrollImmersiveTo((earlier + 1) / (count + 1));
      await expect(immersive.getByRole("tab").nth(earlier)).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(immersive.getByRole("tabpanel")).toHaveAttribute(
        "data-transition-direction",
        "up"
      );
      await expect
        .poll(() =>
          immersive.getByRole("tabpanel").evaluate((element) => ({
            animationName: getComputedStyle(element).animationName,
            enterOffset: getComputedStyle(element)
              .getPropertyValue("--features-wheel-v2-panel-enter-y")
              .trim()
          }))
        )
        .toEqual({ animationName: "features-wheel-v2-panel-reveal", enterOffset: "-28px" });

      await immersive.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const stageTop = window.scrollY + bounds.top;
        const viewport = element.querySelector<HTMLElement>(".features-wheel-layout__viewport")!;
        const scrollRange = bounds.height - viewport.getBoundingClientRect().height;
        window.scrollTo({ behavior: "instant", top: Math.ceil(stageTop + scrollRange + 2) });
      });
      await expect(immersive).toHaveAttribute("data-feature-wheel-sticky-state", "after");
      await expect(immersive.getByRole("tab").last()).toHaveAttribute("aria-selected", "true");
      const releasePoint = await page.evaluate(() => window.scrollY);
      await page.mouse.move(720, 450);
      await page.mouse.wheel(0, 720);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(releasePoint);
      await expectNoHorizontalOverflow(page);
    });

    for (const width of [390, 768, 1024, 1440, 1728] as const) {
      test(`${language} Features Wheel V2 adapts across every Material window at ${width}px`, async ({
        page
      }, testInfo) => {
        testInfo.setTimeout(90_000);

        await openPublicHome(page, language, width, 900);
        const explorer = await stageCardWheel(page);
        await expectWheelArtworkAndTitle(explorer, width);

        const geometry = await explorer.evaluate((element) => {
          const stage = element.getBoundingClientRect();
          const wrapper = element.closest<HTMLElement>(".home-features-wheel-v2");
          const viewport = element.querySelector<HTMLElement>(".features-wheel-layout__viewport")!;
          const body = element.querySelector<HTMLElement>(".features-wheel-layout__body")!;
          const compact = element.querySelector<HTMLElement>(".features-wheel-compact-stack")!;
          const compactItems = Array.from(
            compact.querySelectorAll<HTMLElement>(".features-wheel-compact-stack__item")
          );
          const panel = element.querySelector<HTMLElement>(".features-wheel-panel")!;
          const wheel = element.querySelector<HTMLElement>(".features-option-wheel__frame")!;
          const compactVisible = getComputedStyle(compact).display !== "none";
          const visibleCard = compactVisible ? compactItems[0]! : panel;
          const card = visibleCard.querySelector<HTMLElement>(".features-wheel-card");
          const copy = card?.querySelector<HTMLElement>(".features-wheel-card__copy");
          const description = card?.querySelector<HTMLElement>(".features-wheel-card__description");
          const visual = card?.querySelector<HTMLElement>(".features-wheel-card__visual");
          const cardBox = card?.getBoundingClientRect();
          return {
            bodyDisplay: getComputedStyle(body).display,
            cardDirection: copy ? getComputedStyle(copy).direction : "",
            cardFitsViewport: cardBox
              ? cardBox.left >= -1 && cardBox.right <= document.documentElement.clientWidth + 1
              : false,
            compactCount: compactItems.length,
            compactDisplay: getComputedStyle(compact).display,
            columns: getComputedStyle(body).gridTemplateColumns.split(" ").filter(Boolean).length,
            contentFits:
              Boolean(copy) &&
              copy!.scrollWidth <= copy!.clientWidth + 1 &&
              (!description ||
                !["clip", "hidden"].includes(getComputedStyle(description).overflow)),
            copyClientWidth: copy?.clientWidth ?? 0,
            copyScrollWidth: copy?.scrollWidth ?? 0,
            copyX: copy?.getBoundingClientRect().x ?? 0,
            descriptionClientHeight: description?.clientHeight ?? 0,
            descriptionClamp: description ? getComputedStyle(description).webkitLineClamp : "",
            descriptionOverflow: description ? getComputedStyle(description).overflow : "",
            descriptionScrollHeight: description?.scrollHeight ?? 0,
            documentWidth: document.documentElement.clientWidth,
            horizontalOverflow:
              document.documentElement.scrollWidth - document.documentElement.clientWidth,
            itemOverflow: compactItems[0] ? getComputedStyle(compactItems[0]).overflow : "",
            panelX: panel.getBoundingClientRect().x,
            position: getComputedStyle(viewport).position,
            stageWidth: stage.width,
            visualX: visual?.getBoundingClientRect().x ?? 0,
            wheelX: wheel.getBoundingClientRect().x,
            wrapperWidth: wrapper?.getBoundingClientRect().width ?? 0
          };
        });

        expect(Math.abs(geometry.stageWidth - geometry.wrapperWidth)).toBeLessThanOrEqual(1);
        expect(geometry.stageWidth).toBeLessThanOrEqual(geometry.documentWidth + 1);
        expect(geometry.position).toBe(width < 840 ? "relative" : "sticky");
        expect(geometry.horizontalOverflow).toBe(0);

        if (width < 840) {
          expect(geometry.compactDisplay).toBe("grid");
          const { home } = await publishedHome(page, language);
          expect(geometry.compactCount).toBe(publishedWheelCount(home));
          expect(geometry.bodyDisplay).toBe("none");
          expect(geometry.itemOverflow).toBe("visible");
          expect(geometry.cardFitsViewport).toBe(true);
          expect(geometry.contentFits, JSON.stringify(geometry)).toBe(true);
          expect(geometry.descriptionClamp).toBe("none");
          await expect(explorer.getByRole("tablist")).toBeHidden();
          await expect(explorer.getByRole("tabpanel")).toBeHidden();

          if (width >= 600) {
            if (language === "ar") expect(geometry.visualX).toBeLessThan(geometry.copyX);
            else expect(geometry.visualX).toBeGreaterThan(geometry.copyX);
          }

          await explorer.hover({ position: { x: width / 2, y: 300 } });
          const beforeWheel = await page.evaluate(() => window.scrollY);
          await page.mouse.wheel(0, 360);
          await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(beforeWheel);
        } else {
          expect(geometry.compactDisplay).toBe("none");
          expect(geometry.bodyDisplay).toBe("grid");
          expect(geometry.columns).toBe(2);
          await expect(explorer.getByRole("tablist")).toBeVisible();
          await expect(explorer.getByRole("tabpanel")).toBeVisible();
          if (language === "ar") {
            expect(geometry.wheelX).toBeGreaterThan(geometry.panelX);
            expect(geometry.visualX).toBeLessThan(geometry.copyX);
            expect(geometry.cardDirection).toBe("rtl");
          } else {
            expect(geometry.wheelX).toBeLessThan(geometry.panelX);
            expect(geometry.visualX).toBeGreaterThan(geometry.copyX);
            expect(geometry.cardDirection).toBe("ltr");
          }
        }
      });
    }
  }

  for (const language of publicHomeLanguages) {
    test(`${language} Integrations stays CMS-complete and adaptive across Material windows`, async ({
      page
    }, testInfo) => {
      testInfo.setTimeout(150_000);
      let sectionBackground: string | undefined;
      for (const width of [390, 768, 1024, 1440, 1728] as const) {
        await openPublicHome(page, language, width);
        const section = page.locator(".home-section--logo_grid--integrationsOrbit");
        const composition = section.locator(".home-integrations");
        const map = section.locator(".home-integrations__map");
        const action = section.locator(".home-integrations__copy .cms-link--primary");
        await section.scrollIntoViewIfNeeded();

        const stellarBackground = section.locator("[data-stellar-background]");
        expect(await stellarBackground.count()).toBeLessThanOrEqual(1);
        if ((await stellarBackground.count()) === 1) {
          await expect(stellarBackground).toHaveAttribute(
            "data-stellar-background",
            /^(?:gravity|stars)$/
          );
        }
        await expect(action).toContainText(
          language === "ar" ? "ابدأ التجربة المجانية" : "Start Free Trial"
        );
        await expect(action).toHaveAttribute("href", /\S+/);
        await expect(map).toHaveAttribute("data-integration-count", "6");
        await expect(map.locator(".home-integrations__node")).toHaveCount(6);
        await expect(map.locator(".home-integrations__hub img")).toBeVisible();
        await expect(map.locator("figcaption")).toContainText(
          language === "ar"
            ? "خريطة توضيحية لتكاملات Taskedin"
            : "Illustrative Taskedin integration map"
        );

        const geometry = await composition.evaluate((element) => {
          const style = getComputedStyle(element);
          const mapElement = element.querySelector<HTMLElement>(".home-integrations__map")!;
          const mapBox = mapElement.getBoundingClientRect();
          return {
            columns: style.gridTemplateColumns.split(" ").filter(Boolean).length,
            mapDifference: Math.abs(mapBox.width - mapBox.height),
            maxWidth: Number.parseFloat(style.maxWidth),
            contentWidth: Number.parseFloat(style.getPropertyValue("--content-max-width")),
            sectionBackground: getComputedStyle(element.closest<HTMLElement>(".home-section")!)
              .backgroundColor
          };
        });
        expect(geometry.columns).toBe(width < 840 ? 1 : 2);
        expect(geometry.mapDifference).toBeLessThanOrEqual(1);
        expect(geometry.maxWidth).toBe(geometry.contentWidth);
        sectionBackground ??= geometry.sectionBackground;
        expect(geometry.sectionBackground).toBe(sectionBackground);
        await expectNoHorizontalOverflow(page);
      }
    });
  }

  test("Integrations pointer motion is bounded and reduced motion stays static", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1440);
    const motion = page.locator(".home-integrations__motion");
    const scrollMotionIntoViewport = async (target: Locator, pointer: "enabled" | "disabled") => {
      // Earlier sections can expand after the first scroll. Check visibility
      // and the observer's pointer policy together before moving the mouse.
      await expect
        .poll(() =>
          target.evaluate(async (element, expectedPointer) => {
            element.scrollIntoView({ behavior: "instant", block: "center" });
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
            );
            const bounds = element.getBoundingClientRect();
            const hit = document.elementFromPoint(
              bounds.left + bounds.width * 0.82,
              bounds.top + bounds.height * 0.2
            );
            return (
              element.getAttribute("data-orbit-pointer") === expectedPointer &&
              bounds.bottom > 0 &&
              bounds.top < window.innerHeight &&
              Boolean(hit && element.contains(hit))
            );
          }, pointer)
        )
        .toBe(true);
    };
    await scrollMotionIntoViewport(motion, "enabled");
    await expect(motion).toHaveAttribute("data-orbit-pointer", "enabled");
    const box = await motion.boundingBox();
    expect(box).not.toBeNull();
    await motion.hover({ position: { x: box!.width * 0.82, y: box!.height * 0.2 } });
    await expect
      .poll(() =>
        motion.evaluate((element) =>
          Number.parseFloat(element.style.getPropertyValue("--integrations-scene-x"))
        )
      )
      .toBeCloseTo((0.82 - 0.5) * 18, 0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "domcontentloaded" });
    const reducedMotion = page.locator(".home-integrations__motion");
    await scrollMotionIntoViewport(reducedMotion, "disabled");
    await expect(reducedMotion).toHaveAttribute("data-orbit-pointer", "disabled");
    await expect(reducedMotion).toHaveAttribute("data-orbit-state", "static");
    await expect(reducedMotion.locator(".home-integrations__node").first()).toHaveCSS(
      "animation-name",
      "none"
    );
  });

  for (const language of publicHomeLanguages) {
    test(`${language} Use Cases follows a clicked action but ignores a drag on it`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openPublicHome(page, language, 1440, 900);
      const rail = page.locator(".home-use-cases-rail [data-carousel]");
      await rail.scrollIntoViewIfNeeded();
      await expect(rail.locator('[data-carousel-copy="0"]').first()).toBeAttached();
      const action = rail.locator(
        '[data-carousel-copy="1"][data-carousel-active="true"] .home-feature-card__action a'
      );
      await action.hover();
      const box = await action.boundingBox();
      expect(box).not.toBeNull();
      await page.mouse.down();
      await page.mouse.move(box!.x + box!.width * 0.8, box!.y + box!.height / 2, { steps: 6 });
      await page.mouse.up();
      await expect(page).toHaveURL((url) => url.pathname === homePath(language));
      const href = await action.getAttribute("href");
      expect(href).toMatch(/^\/(?!\/)/);
      const destination = new URL(href!, page.url()).href;
      await action.click();
      await expect(page).toHaveURL(destination);
    });

    test(`${language} Use Cases replays the stagger across both loop seams`, async ({ page }) => {
      await openPublicHome(page, language, 1440, 900);
      const section = page.locator(".home-use-cases-rail");
      const boundary = section.locator("xpath=ancestor::*[@data-motion-boundary]");
      const loop = section.locator("[data-carousel-copy]");
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator('[data-carousel-copy="0"]').first()).toBeAttached();
      await page.evaluate(() => window.scrollTo({ behavior: "instant", top: 0 }));
      await expect(boundary).toHaveAttribute("data-motion-state", "prepared");
      await section.scrollIntoViewIfNeeded();
      await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
      await expect(section.locator('[data-carousel-copy="2"]').first()).toBeAttached();
      const timings = await loop.evaluateAll((slides) =>
        slides.map((slide) => {
          const style = getComputedStyle(slide);
          return [style.animationName, style.animationDelay, style.animationFillMode];
        })
      );
      const count = timings.length / 3;
      const middle = timings.slice(count, count * 2);
      expect(middle[0]).toEqual(["home-section-content-reveal", "0.44s", "both"]);
      expect(middle[1]?.[1]).not.toBe(middle[0]?.[1]);
      expect(timings.slice(0, count)).toEqual(middle);
      expect(timings.slice(count * 2)).toEqual(middle);
    });

    for (const width of [390, 768, 1024, 1440, 1728] as const) {
      test(`${language} Use Cases fills the viewport with centered reference-matched cards at ${width}px`, async ({
        page
      }, testInfo) => {
        testInfo.setTimeout(90_000);

        await openPublicHome(page, language, width);
        const section = page.locator(".home-use-cases-rail");
        const carousel = section.locator(".home-carousel");
        const rail = carousel.locator("[data-carousel]");
        await section.scrollIntoViewIfNeeded();
        await rail.hover();

        await expect(carousel).toHaveAttribute("data-autoplay-interval", "3000");
        await expect(carousel).toHaveAttribute("data-carousel-alignment", "center");
        await expect(carousel).toHaveAttribute("data-carousel-variant", "motion");
        await expect(carousel.locator("[data-carousel-page]")).toHaveCount(0);

        const activeSlide = rail.locator('[data-carousel-copy="1"][data-carousel-active="true"]');
        const inactiveSlide = rail
          .locator('[data-carousel-copy="1"][data-carousel-active="false"]')
          .first();
        await expect(activeSlide).toHaveAttribute("data-carousel-active", "true");
        await expect(activeSlide.locator(".home-feature-card__action .cms-link")).toBeVisible();
        await expect(carousel.locator(".home-carousel__counter")).toBeVisible();
        await expect(carousel.locator(".home-carousel__footer-action .cms-link")).toBeVisible();

        const activeScale = 1.06;
        await expect
          .poll(async () =>
            activeSlide.locator(".home-feature-card").evaluate((card) => {
              const transform = getComputedStyle(card).transform;
              return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
            })
          )
          .toBeCloseTo(activeScale, 2);
        await expect
          .poll(async () =>
            inactiveSlide.locator(".home-feature-card").evaluate((card) => {
              const transform = getComputedStyle(card).transform;
              return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
            })
          )
          .toBeCloseTo(0.96, 2);

        const centerDelta = await activeSlide.evaluate((slide) => {
          const railBox = slide.parentElement!.getBoundingClientRect();
          const slideBox = slide.getBoundingClientRect();
          return Math.abs(slideBox.left + slideBox.width / 2 - (railBox.left + railBox.width / 2));
        });
        expect(centerDelta).toBeLessThanOrEqual(3);

        const fullBleed = await section.evaluate((widget) => {
          const shell = widget.closest<HTMLElement>(
            ".home-section--feature_listing--useCasesSlider"
          )!;
          const railElement = widget.querySelector<HTMLElement>("[data-carousel]")!;
          const shellBox = shell.getBoundingClientRect();
          const railBox = railElement.getBoundingClientRect();
          return {
            railLeft: railBox.left,
            railRight: railBox.right,
            shellLeft: shellBox.left,
            shellRight: shellBox.right,
            viewportWidth: document.documentElement.clientWidth
          };
        });
        expect(Math.abs(fullBleed.shellLeft)).toBeLessThanOrEqual(1);
        expect(Math.abs(fullBleed.shellRight - fullBleed.viewportWidth)).toBeLessThanOrEqual(1);
        expect(Math.abs(fullBleed.railLeft)).toBeLessThanOrEqual(1);
        expect(Math.abs(fullBleed.railRight - fullBleed.viewportWidth)).toBeLessThanOrEqual(1);

        if (width >= 840) {
          const desktopAnatomy = await activeSlide.evaluate((slide) => {
            const card = slide.querySelector<HTMLElement>(".home-feature-card")!;
            const footerAction = slide
              .closest<HTMLElement>(".home-carousel")!
              .querySelector<HTMLElement>(".home-carousel__footer-action")!;
            const controls = slide
              .closest<HTMLElement>(".home-carousel")!
              .querySelector<HTMLElement>(".home-carousel__controls")!;
            const cardBox = card.getBoundingClientRect();
            const actionBox = footerAction.getBoundingClientRect();
            const controlsBox = controls.getBoundingClientRect();
            return {
              actionCenter: actionBox.left + actionBox.width / 2,
              layoutHeight: card.offsetHeight,
              cardHeight: cardBox.height,
              controlsCenter: controlsBox.left + controlsBox.width / 2,
              hasBadge: Boolean(card.querySelector(".home-feature-card__label")),
              hasCopy: Boolean(card.querySelector(".home-feature-card__copy")),
              hasMedia: Boolean(card.querySelector(".home-feature-card__media")),
              viewportCenter: document.documentElement.clientWidth / 2
            };
          });
          expect(desktopAnatomy.layoutHeight).toBe(480);
          expect(desktopAnatomy.cardHeight).toBeCloseTo(480 * 1.06, 0);
          expect(desktopAnatomy.actionCenter).toBeCloseTo(desktopAnatomy.viewportCenter, 0);
          expect(
            language === "en"
              ? desktopAnatomy.controlsCenter > desktopAnatomy.viewportCenter
              : desktopAnatomy.controlsCenter < desktopAnatomy.viewportCenter
          ).toBe(true);
          expect(desktopAnatomy.hasBadge).toBe(true);
          expect(desktopAnatomy.hasCopy).toBe(true);
          expect(desktopAnatomy.hasMedia).toBe(true);
        }
        await expectNoHorizontalOverflow(page);
      });
    }
  }

  for (const language of publicHomeLanguages) {
    for (const railClass of [".home-showcase-rail", ".home-use-cases-rail"]) {
      test(`${language} ${railClass} Features and Use Cases complete the last-to-first slide before invisible loop recenter`, async ({
        page
      }) => {
        await openPublicHome(page, language, 1440);

        const carousel = page.locator(`${railClass} .home-carousel`);
        const rail = carousel.locator("[data-carousel]");
        const previous = carousel.locator(".home-carousel__control").first();
        const next = carousel.locator(".home-carousel__control").last();
        const middleLast = rail.locator('[data-carousel-copy="1"]').last();
        const middleFirst = rail.locator('[data-carousel-copy="1"][data-carousel-index="0"]');

        await carousel.scrollIntoViewIfNeeded();
        await rail.hover();
        await expect(rail.locator('[data-carousel-copy="0"]').first()).toBeAttached();
        // Use Cases opens on the second card. Start both rails at the first
        // card before testing Previous across the seam in either direction.
        await rail.press("Home");
        await expect(middleFirst).toHaveAttribute("data-carousel-active", "true");
        await expectAlignedCarouselSlide(middleFirst);
        await previous.click();
        await expect(middleLast).toHaveAttribute("data-carousel-active", "true");
        await expectAlignedCarouselSlide(middleLast);

        await rail.evaluate((element) => {
          const browserWindow = window as typeof window & {
            __homeCarouselLoopTrace?: {
              sample: () => void;
              samples: Array<{ cloneDelta: number; middleDelta: number }>;
              timer: number;
            };
          };
          const clone = element.querySelector<HTMLElement>(
            '[data-carousel-copy="2"][data-carousel-index="0"]'
          )!;
          const middle = element.querySelector<HTMLElement>(
            '[data-carousel-copy="1"][data-carousel-index="0"]'
          )!;
          const samples: Array<{ cloneDelta: number; middleDelta: number }> = [];
          // Recentring happens on the next frame. A timer alone can miss the
          // aligned clone at high refresh rates or under concurrent browser load.
          const sample = () => {
            const railBox = element.getBoundingClientRect();
            const centered =
              element.closest<HTMLElement>(".home-carousel")?.dataset.carouselAlignment ===
              "center";
            const style = getComputedStyle(element);
            const rtl = style.direction === "rtl";
            const inset = parseFloat(style.scrollPaddingInlineStart) || 0;
            const railOrigin = centered
              ? railBox.left + railBox.width / 2
              : rtl
                ? railBox.right - inset
                : railBox.left + inset;
            const cloneBox = clone.getBoundingClientRect();
            const middleBox = middle.getBoundingClientRect();
            samples.push({
              cloneDelta: Math.abs(
                (centered
                  ? cloneBox.left + cloneBox.width / 2
                  : rtl
                    ? cloneBox.right
                    : cloneBox.left) - railOrigin
              ),
              middleDelta: Math.abs(
                (centered
                  ? middleBox.left + middleBox.width / 2
                  : rtl
                    ? middleBox.right
                    : middleBox.left) - railOrigin
              )
            });
          };
          sample();
          element.addEventListener("scroll", sample, { passive: true });
          const timer = window.setInterval(sample, 12);
          browserWindow.__homeCarouselLoopTrace = { sample, samples, timer };
        });

        await next.click();
        await expect(middleFirst).toHaveAttribute("data-carousel-active", "true");
        await page.waitForTimeout(1_100);
        const samples = await rail.evaluate((element) => {
          const browserWindow = window as typeof window & {
            __homeCarouselLoopTrace?: {
              sample: () => void;
              samples: Array<{ cloneDelta: number; middleDelta: number }>;
              timer: number;
            };
          };
          const trace = browserWindow.__homeCarouselLoopTrace!;
          element.removeEventListener("scroll", trace.sample);
          window.clearInterval(trace.timer);
          return trace.samples;
        });
        const recenterIndex = samples.findIndex(({ middleDelta }) => middleDelta <= 3);
        const cloneCenterIndex = samples.findIndex(({ cloneDelta }) => cloneDelta <= 0.25);

        expect(recenterIndex).toBeGreaterThan(0);
        expect(cloneCenterIndex).toBeGreaterThan(0);
        expect(cloneCenterIndex).toBeLessThan(recenterIndex);
        expect(
          samples.slice(cloneCenterIndex, recenterIndex).every(({ cloneDelta }) => cloneDelta <= 3)
        ).toBe(true);
        expect(samples.slice(recenterIndex).every(({ middleDelta }) => middleDelta <= 3)).toBe(
          true
        );
        expect(
          Math.min(...samples.slice(0, recenterIndex + 1).map(({ cloneDelta }) => cloneDelta))
        ).toBeLessThanOrEqual(0.25);
        await expectAlignedCarouselSlide(middleFirst);
      });
    }
  }

  for (const language of publicHomeLanguages) {
    for (const width of [390, 768, 1024] as const) {
      test(`${language} capabilities use open sticky stack cards below the large window at ${width}px`, async ({
        page
      }) => {
        await openPublicHome(page, language, width);
        const section = page.locator(".home-capability-columns");
        const selector = section.locator(".home-capability-selector");
        await section.scrollIntoViewIfNeeded();
        await expect(selector).toHaveAttribute("data-capability-layout", "scroll-stack");

        const geometry = await selector.locator("[data-capability-index]").evaluateAll((cards) =>
          cards.map((card) => {
            const panel = card.querySelector<HTMLElement>(".home-feature-card__expanded-panel");
            const title = card.querySelector<HTMLElement>(".home-feature-card__title");
            const style = getComputedStyle(card);
            return {
              panelDisplay: panel ? getComputedStyle(panel).display : "missing",
              position: style.position,
              radius: style.borderRadius,
              titleTransform: title ? getComputedStyle(title).transform : "missing"
            };
          })
        );

        expect(geometry.length).toBeGreaterThan(0);
        expect(geometry.length).toBeLessThanOrEqual(6);
        expect(geometry.every((card) => card.panelDisplay === "grid")).toBe(true);
        expect(geometry.every((card) => card.position === "sticky")).toBe(true);
        expect(geometry.every((card) => card.radius === "12px")).toBe(true);
        expect(geometry.every((card) => card.titleTransform === "none")).toBe(true);
        await expectNoHorizontalOverflow(page);
      });
    }
  }

  test("desktop capabilities keep exact rail geometry and pointer-proximity glow", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1440);
    const section = page.locator(".home-capability-columns");
    const selector = section.locator(".home-capability-selector");
    await section.scrollIntoViewIfNeeded();
    await expect(selector).toHaveAttribute("data-capability-layout", "columns");
    await expect
      .poll(() =>
        section.evaluate((element) =>
          ["revealed", "visible"].includes(
            element.closest("[data-motion-boundary]")?.getAttribute("data-motion-state") ?? ""
          )
        )
      )
      .toBe(true);

    const cards = selector.locator("[data-capability-index]");
    const geometry = await cards.evaluateAll((elements) => {
      // CSS color-mix and direct colors serialize differently even at 100% tint.
      const paint = document.createElement("canvas").getContext("2d")!;
      function normalizedColor(value: string) {
        paint.fillStyle = value;
        paint.fillRect(0, 0, 1, 1);
        return paint.getImageData(0, 0, 1, 1).data.join(",");
      }
      return elements.map((card) => {
        const label = card.querySelector<HTMLElement>(".home-feature-card__label");
        const title = card.querySelector<HTMLElement>(".home-feature-card__title");
        const box = card.getBoundingClientRect();
        const style = getComputedStyle(card);
        return {
          borderTopColor: normalizedColor(style.borderTopColor),
          height: box.height,
          labelAlign: label ? getComputedStyle(label).textAlign : "missing",
          labelColor: label ? normalizedColor(getComputedStyle(label).color) : "missing",
          labelSize: label ? getComputedStyle(label).fontSize : "missing",
          state: card.getAttribute("data-capability-state"),
          titleRotation: title ? new DOMMatrixReadOnly(getComputedStyle(title).transform).b : 0,
          transitionDurations: style.transitionDuration.split(", "),
          width: box.width
        };
      });
    });
    const expanded = geometry.filter((card) => card.state === "expanded");
    const condensed = geometry.filter((card) => card.state === "condensed");

    expect(expanded).toHaveLength(1);
    expect(geometry.every((card) => Math.abs(card.height - 460) <= 1)).toBe(true);
    expect(condensed.every((card) => Math.abs(card.width - 120) <= 1)).toBe(true);
    expect(condensed.every((card) => card.labelSize === "9px")).toBe(true);
    expect(condensed.every((card) => card.labelAlign === "center")).toBe(true);
    expect(condensed.every((card) => card.labelColor === card.borderTopColor)).toBe(true);
    expect(condensed.every((card) => Math.abs(card.titleRotation) > 0.5)).toBe(true);
    expect(expanded[0]!.titleRotation).toBe(0);
    expect([...new Set(geometry.flatMap((card) => card.transitionDurations))]).toEqual(["0.75s"]);
    await expect
      .poll(() => selector.evaluate((element) => getComputedStyle(element).gap))
      .toBe("10px");

    const activeCardIndex = geometry.findIndex((card) => card.state === "expanded");
    const activeCard = cards.nth(activeCardIndex);
    const activeAnatomy = await activeCard.evaluate((card) => {
      const panel = card.querySelector<HTMLElement>(".home-feature-card__expanded-panel")!;
      const copy = card.querySelector<HTMLElement>(".home-feature-card__copy")!;
      const media = card.querySelector<HTMLElement>(".home-feature-card__media")!;
      const expandedLabel = card.querySelector<HTMLElement>(".home-feature-card__label")!;
      const cardBox = card.getBoundingClientRect();
      const copyBox = copy.getBoundingClientRect();
      const mediaBox = media.getBoundingClientRect();
      const mediaStyle = getComputedStyle(media);
      return {
        cardHeight: cardBox.height,
        copyWidth: copyBox.width,
        expandedLabelDisplay: getComputedStyle(expandedLabel).display,
        mediaHeight: mediaBox.height,
        mediaPaddingBottom: mediaStyle.paddingBottom,
        mediaPaddingLeft: mediaStyle.paddingLeft,
        mediaPaddingRight: mediaStyle.paddingRight,
        mediaPaddingTop: mediaStyle.paddingTop,
        mediaWidth: mediaBox.width,
        panelHeight: panel.getBoundingClientRect().height
      };
    });
    expect(activeAnatomy.expandedLabelDisplay).not.toBe("none");
    expect(activeAnatomy.mediaWidth).toBeGreaterThan(activeAnatomy.copyWidth * 1.5);
    expect(Math.abs(activeAnatomy.mediaHeight - activeAnatomy.panelHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(activeAnatomy.panelHeight - activeAnatomy.cardHeight)).toBeLessThanOrEqual(4);
    expect(activeAnatomy.mediaPaddingTop).toBe("20px");
    expect(activeAnatomy.mediaPaddingBottom).toBe("20px");
    expect(activeAnatomy.mediaPaddingLeft).toBe("20px");
    expect(activeAnatomy.mediaPaddingRight).toBe("20px");

    const box = await activeCard.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width - 3, box!.y + box!.height / 2);
    await expect
      .poll(() =>
        activeCard.evaluate((card) =>
          Number(card.style.getPropertyValue("--capability-border-glow-opacity"))
        )
      )
      .toBeGreaterThan(0.85);
    await expect
      .poll(() =>
        activeCard.evaluate((card) => card.style.getPropertyValue("--capability-aura-opacity"))
      )
      .toBe("0.5");

    const transitionTargetIndex = geometry.findIndex((card) => card.state === "condensed");
    const transitionTarget = cards.nth(transitionTargetIndex);
    const outgoingTitle = activeCard.locator("h3");
    const incomingLabel = transitionTarget.locator(".home-feature-card__label");
    const incomingTitle = transitionTarget.locator("h3");
    const transitionTargetBox = await transitionTarget.boundingBox();
    expect(transitionTargetBox).not.toBeNull();
    await page.mouse.move(
      transitionTargetBox!.x + transitionTargetBox!.width / 2,
      transitionTargetBox!.y + transitionTargetBox!.height / 2
    );
    await page.waitForTimeout(75);
    const transitioningWidth = await transitionTarget.evaluate(
      (card) => card.getBoundingClientRect().width
    );
    expect(transitioningWidth).toBeGreaterThan(125);
    expect(transitioningWidth).toBeLessThan(expanded[0]!.width - 5);
    const readTitleMotion = (title: Element) => {
      const style = getComputedStyle(title);
      return {
        opacity: Number(style.opacity),
        rotation: Math.abs(new DOMMatrixReadOnly(style.transform).b)
      };
    };
    const earlyCopyMotion = await incomingTitle.evaluate(readTitleMotion);
    expect(earlyCopyMotion.opacity).toBe(1);
    expect(earlyCopyMotion.rotation).toBeGreaterThan(0);
    await expect(incomingLabel).toHaveCSS("opacity", "1");
    await expect(incomingLabel).toBeVisible();
    await expect
      .poll(() => outgoingTitle.evaluate(readTitleMotion))
      .toMatchObject({
        opacity: 1,
        rotation: expect.closeTo(0.536, 2)
      });
    await expect
      .poll(() => transitionTarget.evaluate((card) => card.getBoundingClientRect().width), {
        timeout: 1000
      })
      .toBeCloseTo(expanded[0]!.width, 0);
    await expect
      .poll(() => incomingTitle.evaluate(readTitleMotion))
      .toEqual({
        opacity: 1,
        rotation: 0
      });
  });

  for (const language of publicHomeLanguages) {
    test(`${language} Our Features autoplay never changes the page scroll position`, async ({
      page
    }) => {
      await openPublicHome(page, language, 1200);
      const showcase = page.locator(".home-showcase-rail .home-carousel");
      const counter = showcase.locator(".home-carousel__counter");

      await showcase.evaluate((element) => {
        document.documentElement.style.scrollBehavior = "auto";
        element.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
      });
      await page.mouse.move(0, 0);
      await page
        .locator(".shell-header-row .shell-brand")
        .evaluate((element: HTMLElement) => element.focus({ preventScroll: true }));
      await expect(showcase).toHaveAttribute("data-autoplay-state", "playing");
      await expect(showcase).toHaveAttribute("data-autoplay-interval", "3500");
      const initialCounter = await counter.textContent();
      const initialScrollY = await page.evaluate(() => window.scrollY);

      await expect.poll(() => counter.textContent(), { timeout: 6_000 }).not.toBe(initialCounter);
      const finalScrollY = await page.evaluate(() => window.scrollY);

      expect(Math.abs(finalScrollY - initialScrollY)).toBeLessThanOrEqual(1);
    });
  }

  test("desktop Features mega-menu supports hover, focus, and Escape", async ({ page }) => {
    await openPublicHome(page, "en", 1200);
    const item = page
      .locator(".shell-nav--responsive .shell-nav-item--group")
      .filter({ has: page.getByRole("link", { exact: true, name: "Features" }) })
      .first();
    const trigger = item.getByRole("link", { exact: true, name: "Features" });
    const panel = item.locator(".shell-submenu");

    await trigger.hover();
    await expect(item).toHaveAttribute("data-open", "true");
    await expect(panel).toHaveAttribute("aria-hidden", "false");

    await page.mouse.move(0, 900);
    await expect(item).toHaveAttribute("data-open", "false");

    await trigger.focus();
    await expect(item).toHaveAttribute("data-open", "true");
    await page.keyboard.press("Escape");
    await expect(item).toHaveAttribute("data-open", "false");
    await expect(trigger).toBeFocused();
  });

  for (const language of publicHomeLanguages) {
    test(`${language} Features label remains a navigable desktop submenu trigger`, async ({
      page
    }) => {
      await openPublicHome(page, language, 1200);
      const label = language === "ar" ? "المميزات" : "Features";
      const item = page
        .locator(".shell-nav--responsive .shell-nav-item--group")
        .filter({ has: page.getByRole("link", { exact: true, name: label }) })
        .first();
      const link = item.getByRole("link", { exact: true, name: label });
      const panel = item.locator(".shell-submenu");
      const localized = language === "ar" && (await hasLocalizedFeatureRoutes(page));
      const expectedPath = `${homePath(language).replace(/\/$/, "")}/${localized ? "المميزات" : "features"}`;
      const navigationSurface = page.locator(".shell-navigation-surface.shell-drawer");
      const headerRow = page.locator(".shell-header-row");

      expect(decodeURI((await link.getAttribute("href"))!)).toBe(expectedPath);
      await expect(link.locator(".shell-group-indicator")).toBeVisible();
      await expect(item.locator(":scope > .shell-navigation-group-heading > button")).toBeHidden();
      const verticalCenters = await Promise.all(
        [headerRow, navigationSurface].map((locator) =>
          locator.evaluate((element) => {
            const bounds = element.getBoundingClientRect();
            return bounds.top + bounds.height / 2;
          })
        )
      );
      expect(Math.abs(verticalCenters[0]! - verticalCenters[1]!)).toBeLessThanOrEqual(1);
      await link.hover();
      await expect(panel).toHaveAttribute("aria-hidden", "false");
      await link.click();
      await expect(page).toHaveURL((url) => decodeURI(url.pathname) === expectedPath);
      await expect(page.locator("[data-public-page-loader]:visible")).toHaveCount(0);
      await expect(panel).toHaveAttribute("aria-hidden", "true");
      await link.hover({ position: { x: 12, y: 12 } });
      await expect(panel).toHaveAttribute("aria-hidden", "true");
      await page.mouse.move(0, 700);
      await link.hover();
      await expect(panel).toHaveAttribute("aria-hidden", "false");
      await link.click();
      await expect(panel).toHaveAttribute("aria-hidden", "true");
      await page.mouse.move(0, 700);
      await link.hover();
      await page.mouse.move(0, 700);
      await expect(panel).toHaveAttribute("aria-hidden", "true");
    });
  }

  test("mobile Features disclosure supports pointer and keyboard without replacing the label link", async ({
    page
  }) => {
    await openPublicHome(page, "en", 390);
    await page.locator(".shell-menu-button").click();
    const heading = page
      .locator(".shell-mobile-group-heading")
      .filter({ hasText: "Features" })
      .first();
    const link = heading.locator("a");
    const disclosure = heading.locator("button");
    const panel = page.locator(`#${await disclosure.getAttribute("aria-controls")}`);

    await expect(link).toHaveAttribute("href", "/en/features");
    await expect(link.locator(".shell-group-indicator")).toBeHidden();
    await expect(disclosure.locator(".shell-group-indicator")).toHaveCount(0);
    await expect(disclosure).toBeVisible();
    await disclosure.click();
    await expect(panel).toBeVisible();
    await disclosure.press("Space");
    await expect(panel).toBeHidden();
    await disclosure.press("Enter");
    await expect(panel).toBeVisible();
  });

  test("mobile drawer traps focus, closes on Escape, and restores its trigger", async ({
    page
  }) => {
    await openPublicHome(page, "en", 390);
    const trigger = page.locator(".shell-menu-button");
    const drawer = page.locator("#shell-mobile-drawer");

    await trigger.click();
    await expect(drawer).toHaveAttribute("data-open", "true");
    await expect(drawer).toHaveAttribute("aria-modal", "true");
    await expect(drawer.locator(".shell-drawer-close")).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    expect(await drawer.evaluate((element) => element.contains(document.activeElement))).toBe(true);

    await page.keyboard.press("Escape");
    await expect(drawer).toHaveAttribute("data-open", "false");
    await expect(trigger).toBeFocused();
  });

  test("solution tabs, capability selector, carousel, and FAQ expose synchronized state", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1200);

    const tablist = page.locator(".home-solution-tabs").getByRole("tablist");
    const tabs = tablist.getByRole("tab");
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await tabs.nth(1).press("ArrowRight");
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    const activePanelId = await tabs.nth(2).getAttribute("aria-controls");
    await expect(page.locator(`[id="${activePanelId}"]`)).not.toHaveAttribute(
      "aria-hidden",
      "true"
    );

    const capabilities = page.locator("[data-capability-selector]").first();
    const capabilityItems = capabilities.locator("[data-capability-index]");
    await capabilityItems.nth(2).click();
    await expect(capabilities).toHaveAttribute("data-capability-active-index", "2");
    await capabilityItems.nth(2).press("ArrowRight");
    await expect(capabilities).toHaveAttribute("data-capability-active-index", "3");

    await page.setViewportSize({ width: 768, height: 900 });
    const carousel = page
      .locator(".home-carousel")
      .filter({ has: page.locator("[data-carousel-page]") })
      .first();
    const pages = carousel.locator("[data-carousel-page]");
    await carousel.hover();
    await pages.nth(1).click();
    await expect(pages.nth(1)).toHaveAttribute("aria-current", "true");
    await page.waitForTimeout(900);
    await carousel.locator(".home-carousel__control").last().click();
    await expect(pages.nth(2)).toHaveAttribute("aria-current", "true");

    const questions = page.locator(".home-faq__question");
    await expect(questions.first()).toHaveAttribute("aria-expanded", "true");
    await questions.nth(1).click();
    await expect(questions.first()).toHaveAttribute("aria-expanded", "false");
    await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "true");
    await questions.nth(1).click();
    await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "false");
  });

  test("language switch preserves the Home route while changing locale and direction", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1200);
    await page.getByRole("link", { name: "Switch to Arabic" }).click();

    await expect(page).toHaveURL((url) => url.pathname === homePath("ar"));
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expectCompletePublicHomeComposition(page);
  });

  test("managed Hero text stays centered while its exact phrase width changes", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1440);
    const headline = page.locator(".home-hero__headline");
    const managedText = headline.locator(".cms-managed-text");
    const rotation = managedText.locator(".cms-managed-text__rotation").first();
    const measure = rotation.locator(".cms-managed-text__measure").first();

    await expect(managedText).toHaveAttribute("data-managed-text-mode", "rotating");
    await expect(rotation).toHaveAttribute("data-managed-rotation-measured", "true");
    const initial = await measure.evaluate((element) => ({
      text: element.textContent,
      width: element.getBoundingClientRect().width
    }));
    const geometry = await headline.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const phrase = element.querySelector<HTMLElement>(".cms-managed-text__phrase");
      const rotation = element.querySelector<HTMLElement>(".cms-managed-text__rotation");
      return {
        center: box.left + box.width / 2,
        fontSize: getComputedStyle(element).fontSize,
        phraseFontSize: phrase ? getComputedStyle(phrase).fontSize : "",
        rotationOverflowX: rotation ? getComputedStyle(rotation).overflowX : "",
        rotationOverflowY: rotation ? getComputedStyle(rotation).overflowY : "",
        viewportCenter: window.innerWidth / 2
      };
    });

    expect(Math.abs(geometry.center - geometry.viewportCenter)).toBeLessThanOrEqual(1);
    expect(geometry.phraseFontSize).toBe(geometry.fontSize);
    expect(geometry.rotationOverflowX).toBe("visible");
    expect(geometry.rotationOverflowY).toBe("clip");
    await expect.poll(async () => measure.textContent(), { timeout: 3_500 }).not.toBe(initial.text);
    const nextWidth = await measure.evaluate((element) => element.getBoundingClientRect().width);
    expect(Math.abs(nextWidth - initial.width)).toBeGreaterThan(1);
    await expectNoHorizontalOverflow(page);
  });

  test("managed Hero text advances as soon as the visible section is hydrated", async ({
    page
  }) => {
    await page.setViewportSize({ width: 1440, height: 1_000 });
    await page.addInitScript(() => {
      const browserWindow = window as typeof window & {
        __taskedinManagedPhraseHistory?: string[];
      };
      browserWindow.__taskedinManagedPhraseHistory = [];

      const recordPhrase = () => {
        const phrase = document.querySelector<HTMLElement>(
          ".home-section--hero--homeHeroV2 .cms-managed-text__phrase:not([data-managed-phrase-state='outgoing'])"
        );
        const text = phrase?.textContent?.trim();
        const history = browserWindow.__taskedinManagedPhraseHistory;
        if (text && history && history.at(-1) !== text) history.push(text);
      };

      new MutationObserver(recordPhrase).observe(document, {
        attributeFilter: ["data-managed-phrase-state"],
        attributes: true,
        childList: true,
        subtree: true
      });
      document.addEventListener("DOMContentLoaded", recordPhrase, { once: true });
    });

    const response = await page.goto(homePath("en"), { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBe(true);
    await expect(page.locator(".home-hero .cms-managed-text")).toHaveAttribute(
      "data-managed-text-mode",
      "rotating"
    );
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (window as typeof window & { __taskedinManagedPhraseHistory?: string[] })
                .__taskedinManagedPhraseHistory?.length ?? 0
          ),
        { timeout: 1_500 }
      )
      .toBeGreaterThanOrEqual(2);
  });

  test("Hero pause freezes coordinated motion until explicit resume", async ({ page }) => {
    await openPublicHome(page, "en", 1440);
    const hero = page.locator(".home-hero");
    const toggle = hero.locator(".home-hero__motion-toggle");
    const phrase = hero.locator(".cms-managed-text__measure").first();
    const decorations = hero.locator("[data-hero-decoration-state]");

    await expect(toggle).toBeVisible();
    await expect(decorations).toHaveAttribute("data-hero-decoration-state", "running");
    await toggle.click();
    await expect(toggle).toHaveAttribute("data-hero-motion-action", "resume");
    await expect(decorations).toHaveAttribute("data-hero-decoration-state", "paused");
    const pausedPhrase = await phrase.textContent();
    await page.waitForTimeout(2_300);
    await expect(phrase).toHaveText(pausedPhrase ?? "");

    await toggle.click();
    await expect(toggle).toHaveAttribute("data-hero-motion-action", "pause");
    await expect(decorations).toHaveAttribute("data-hero-decoration-state", "running");
    await expect.poll(() => phrase.textContent(), { timeout: 3_000 }).not.toBe(pausedPhrase);
  });

  test("feature rails pause transiently while direct interaction keeps autoplay eligible", async ({
    page
  }) => {
    await openPublicHome(page, "en", 1440);
    const outsideFocus = page.locator(".shell-header-row .shell-brand");

    for (const selector of [".home-showcase-rail", ".home-use-cases-rail"]) {
      const carousel = page.locator(`${selector} .home-carousel`);
      const rail = carousel.locator("[data-carousel]");
      const previous = carousel.locator(".home-carousel__control").first();
      const next = carousel.locator(".home-carousel__control").last();
      await carousel.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");
      await expect(carousel).toHaveAttribute("data-stop-autoplay-on-interaction", "false");
      await expect(carousel).toHaveAttribute("data-loop", "true");
      await expect(carousel).toHaveAttribute("data-draggable", "true");
      await expect(carousel.locator(".home-carousel__autoplay")).toHaveCount(0);

      await rail.hover();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");
      const hold = { button: 0, isPrimary: true, pointerType: "touch", pointerId: 1 };
      await rail.dispatchEvent("pointerdown", hold);
      await expect(carousel).toHaveAttribute("data-autoplay-state", "paused");
      await rail.dispatchEvent("pointerup", hold);
      await page.mouse.move(0, 0);
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");
      await rail.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "paused");
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");

      await previous.click();
      await page.mouse.move(0, 0);
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");
      await next.click();
      await page.mouse.move(0, 0);
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");

      await rail.dispatchEvent("pointerdown", { button: 0, clientX: 120, pointerType: "touch" });
      await rail.dispatchEvent("pointerup", { button: 0, clientX: 120, pointerType: "touch" });
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");

      await rail.focus();
      await rail.press("ArrowRight");
      await outsideFocus.focus();
      await expect(carousel).toHaveAttribute("data-autoplay-state", "playing");

      await rail.evaluate((element) => element.scrollBy({ left: 80 }));
      await outsideFocus.focus();
      await expect(carousel).not.toHaveAttribute("data-autoplay-state", "stopped");
    }
  });

  test("retained local CMS media is served same-origin without broken requests", async ({
    page
  }, testInfo) => {
    const failedMedia: string[] = [];
    page.on("requestfailed", (request) => {
      if (request.url().includes("/uploads/public-design/")) failedMedia.push(request.url());
    });
    page.on("response", (response) => {
      if (response.url().includes("/uploads/public-design/") && !response.ok()) {
        failedMedia.push(`${response.status()} ${response.url()}`);
      }
    });

    await openPublicHome(page, "en", 1440);
    const retainedAssets = page.locator('img[src*="/uploads/"]');
    testInfo.skip(
      (await retainedAssets.count()) === 0,
      "The current Admin-managed Home composition does not select retained local media."
    );
    const seededAsset = retainedAssets.first();
    await expect(seededAsset).toBeVisible();
    const src = await seededAsset.getAttribute("src");
    expect(src).toBeTruthy();
    expect(new URL(src!, page.url()).origin).toBe(new URL(page.url()).origin);
    expect(new URL(src!, page.url()).pathname).toMatch(/^\/uploads\//);
    const response = await page.request.get(src!);
    expect(response.status()).toBe(200);
    expect(response.headers()["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(failedMedia).toEqual([]);
  });

  test("failed Hero and showcase CMS media recover to neutral states", async ({ page }) => {
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "image") {
        await route.abort("failed");
        return;
      }
      await route.continue();
    });
    await openPublicHome(page, "en", 1440);

    await expect(page.locator(".home-hero__device--browser .empty-media")).toBeVisible();
    await expect(
      page.locator(".home-showcase-rail .home-card__media .empty-media").first()
    ).toBeVisible();
    // The wheel hydrates on approach. Let it handle errors that occurred
    // before hydration, then check the full page for broken images.
    const wheel = page.locator(".features-wheel-layout").first();
    await wheel.scrollIntoViewIfNeeded();
    await expect(wheel).toHaveAttribute("data-feature-wheel-ready", "true");
    await expect
      .poll(() =>
        page
          .locator("main img")
          .evaluateAll(
            (images: HTMLImageElement[]) =>
              images.filter((image) => image.complete && image.naturalWidth === 0).length
          )
      )
      .toBe(0);
  });

  for (const width of [390, 1024] as const) {
    test(`a 200% effective zoom viewport at ${width}px keeps actions separated`, async ({
      baseURL,
      browser
    }) => {
      const context = await browser.newContext({
        baseURL,
        deviceScaleFactor: 2,
        viewport: { height: 900, width }
      });
      const page = await context.newPage();
      try {
        await openPublicHome(page, "en", width, 900);
        await expectBreakpointNavigation(page, width);
        await expectCompletePublicHomeComposition(page);
        await expectVisibleElementsDoNotOverlap(
          page,
          "header.shell-header a, header.shell-header button"
        );
        await expectVisibleElementsDoNotOverlap(page, ".home-hero .home-widget__actions a");
        await expectVisibleElementsDoNotOverlap(
          page,
          ".home-showcase-rail .home-carousel__controls > *"
        );
        await expectNoHorizontalOverflow(page);
      } finally {
        await context.close();
      }
    });
  }
});

for (const language of publicHomeLanguages) {
  test(`${language} recovery action has a managed label and safe Home destination`, async ({
    page
  }) => {
    const missingPath = `${homePath(language).replace(/\/$/, "")}/missing-managed-cta-page`;
    await page.goto(missingPath || "/missing-managed-cta-page", { waitUntil: "domcontentloaded" });
    const label = language === "ar" ? "العودة إلى الرئيسية" : "Back to home";
    await expect(page.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      homePath(language)
    );
    await expectNoUnsafePublicCtas(page);
  });
}

test("below-fold sections re-arm below the viewport and replay on the next downward pass", async ({
  page
}) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundaries = page.locator('[data-motion-boundary][data-motion-replay="true"]');
  const belowFoldStates = await boundaries.evaluateAll((nodes) =>
    nodes
      .filter((node) => node.getBoundingClientRect().top > window.innerHeight)
      .slice(0, 6)
      .map((node) => node.getAttribute("data-motion-state"))
  );
  expect(belowFoldStates.length).toBeGreaterThan(1);
  expect(belowFoldStates.every((state) => state === "prepared")).toBe(true);
  const boundaryIndex = await boundaries.evaluateAll((nodes) =>
    nodes.findIndex((node) => node.getBoundingClientRect().top > window.innerHeight)
  );

  expect(boundaryIndex).toBeGreaterThanOrEqual(0);
  const boundary = boundaries.nth(boundaryIndex);
  await expect(boundary).toHaveAttribute("data-motion-state", "prepared");
  await boundary.evaluate((element) => {
    const browserWindow = window as typeof window & {
      __taskedinBoundaryStates?: string[];
      __taskedinBoundaryObserver?: MutationObserver;
    };
    browserWindow.__taskedinBoundaryStates = [element.getAttribute("data-motion-state") ?? ""];
    browserWindow.__taskedinBoundaryObserver?.disconnect();
    browserWindow.__taskedinBoundaryObserver = new MutationObserver(() => {
      browserWindow.__taskedinBoundaryStates?.push(element.getAttribute("data-motion-state") ?? "");
    });
    browserWindow.__taskedinBoundaryObserver.observe(element, {
      attributeFilter: ["data-motion-state"],
      attributes: true
    });
  });

  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
  expect(
    await page.evaluate(() => {
      const browserWindow = window as typeof window & {
        __taskedinBoundaryStates?: string[];
      };
      return browserWindow.__taskedinBoundaryStates;
    })
  ).toEqual(["prepared", "revealed"]);

  await page.evaluate(() => window.scrollTo({ behavior: "auto", top: 0 }));
  await expect(boundary).toHaveAttribute("data-motion-state", "prepared");

  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
  await expect(boundary).not.toHaveAttribute("data-motion-revealed", "true");
});

test("staged Hero media enters once without a visible-hide-visible hydration flash", async ({
  page
}) => {
  await page.addInitScript(() => {
    const browserWindow = window as typeof window & {
      __taskedinHeroOpacitySamples?: number[];
    };
    browserWindow.__taskedinHeroOpacitySamples = [];
    let firstMediaSampleAt: number | null = null;
    const sampleUntilSettled = () => {
      const media = document.querySelector<HTMLElement>(
        ".home-hero__device--browser, .home-hero__device--mobile"
      );
      if (media) {
        firstMediaSampleAt ??= performance.now();
        browserWindow.__taskedinHeroOpacitySamples?.push(
          Number.parseFloat(window.getComputedStyle(media).opacity)
        );
      }
      if (firstMediaSampleAt === null || performance.now() - firstMediaSampleAt < 12_000) {
        window.requestAnimationFrame(sampleUntilSettled);
      }
    };
    window.requestAnimationFrame(sampleUntilSettled);
  });

  await openPublicHome(page, "en", 1440, 900);
  const heroBoundary = page
    .locator(".home-hero")
    .locator("xpath=ancestor::*[@data-motion-boundary]");
  await expect(page.locator("html")).toHaveAttribute("data-motion-controller-ready", "true");
  await expect(heroBoundary).toHaveAttribute("data-motion-state", "hero-revealed");
  await page.waitForTimeout(3_600);

  const samples = await page.evaluate(
    () =>
      (window as typeof window & { __taskedinHeroOpacitySamples?: number[] })
        .__taskedinHeroOpacitySamples ?? []
  );
  expect(samples.length).toBeGreaterThan(3);
  expect(Math.min(...samples)).toBeLessThan(0.2);
  const firstVisibleIndex = samples.findIndex((opacity) => opacity >= 0.99);
  expect(firstVisibleIndex).toBeGreaterThanOrEqual(0);
  expect(samples.slice(firstVisibleIndex).every((opacity) => opacity >= 0.99)).toBe(true);
});

test("scrolling upward never prepares a replay section that is still visible", async ({ page }) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundaries = page.locator('[data-motion-boundary][data-motion-replay="true"]');
  const boundaryIndex = await boundaries.evaluateAll((nodes) =>
    nodes.findIndex((node) => node.getBoundingClientRect().top > window.innerHeight)
  );
  expect(boundaryIndex).toBeGreaterThanOrEqual(0);

  const boundary = boundaries.nth(boundaryIndex);
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
  await boundary.evaluate((element) => {
    const browserWindow = window as typeof window & { __taskedinVisibleBoundaryStates?: string[] };
    browserWindow.__taskedinVisibleBoundaryStates = [];
    new MutationObserver(() => {
      browserWindow.__taskedinVisibleBoundaryStates?.push(
        element.getAttribute("data-motion-state") ?? ""
      );
    }).observe(element, { attributeFilter: ["data-motion-state"], attributes: true });
    const layoutBoundary = element.closest(".section-shell") ?? element;
    const upwardDelta = layoutBoundary.getBoundingClientRect().top - (window.innerHeight - 50);
    window.scrollBy({ behavior: "instant", top: upwardDelta });
  });

  await expect(boundary).toHaveAttribute("data-motion-state", "visible");
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __taskedinVisibleBoundaryStates?: string[] })
          .__taskedinVisibleBoundaryStates ?? []
    )
  ).not.toContain("prepared");
});

test("rapid upward and downward reversal does not replay a boundary that stayed on screen", async ({
  page
}) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundary = page.locator('[data-motion-boundary][data-motion-replay="true"]').first();
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");

  const result = await boundary.evaluate(async (element) => {
    const layoutBoundary = element.closest(".section-shell") ?? element;
    const moveBoundaryTopTo = (top: number) => {
      const bounds = layoutBoundary.getBoundingClientRect();
      window.scrollTo({ behavior: "instant", top: window.scrollY + bounds.top - top });
    };
    moveBoundaryTopTo(600);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    const states: string[] = [];
    const tops: number[] = [];
    const observer = new MutationObserver(() => {
      states.push(element.getAttribute("data-motion-state") ?? "");
      tops.push(layoutBoundary.getBoundingClientRect().top);
    });
    observer.observe(element, { attributeFilter: ["data-motion-state"], attributes: true });

    moveBoundaryTopTo(850);
    tops.push(layoutBoundary.getBoundingClientRect().top);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 30));
    moveBoundaryTopTo(650);
    tops.push(layoutBoundary.getBoundingClientRect().top);
    await new Promise<void>((resolve) =>
      window.setTimeout(() => requestAnimationFrame(() => resolve()), 160)
    );
    observer.disconnect();

    return {
      finalState: element.getAttribute("data-motion-state"),
      states,
      tops
    };
  });

  expect(Math.max(...result.tops)).toBeLessThan(900);
  expect(result.states).not.toContain("prepared");
  expect(result.states).not.toContain("revealed");
  expect(result.finalState).toBe("visible");
});

test("a replay section rearms as soon as its complete shell moves below the viewport", async ({
  page
}) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundaries = page.locator('[data-motion-boundary][data-motion-replay="true"]');
  const boundaryIndex = await boundaries.evaluateAll((nodes) => {
    let selectedIndex = -1;
    let largestInset = 0;
    nodes.forEach((node, index) => {
      const shell = node.closest(".section-shell") ?? node;
      const inset = node.getBoundingClientRect().top - shell.getBoundingClientRect().top;
      if (inset > largestInset) {
        largestInset = inset;
        selectedIndex = index;
      }
    });
    return { largestInset, selectedIndex };
  });
  expect(boundaryIndex.largestInset).toBeGreaterThan(4);

  const boundary = boundaries.nth(boundaryIndex.selectedIndex);
  // Mount deferred sections before measuring. A scroll can leave the shell at
  // its target for one frame, then shift again while earlier content loads.
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toBeInViewport();
  await expect(async () => {
    const start = await boundary.evaluate(async (element) => {
      const shell = element.closest(".section-shell") ?? element;
      const target = window.innerHeight + 100;
      window.scrollBy({ behavior: "instant", top: shell.getBoundingClientRect().top - target });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      return {
        offset: Math.abs(shell.getBoundingClientRect().top - target),
        state: element.getAttribute("data-motion-state")
      };
    });
    expect(start.offset).toBeLessThanOrEqual(1);
    expect(start.state).toBe("prepared");
  }).toPass({ timeout: 7500 });
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");

  const result = await boundary.evaluate(async (element) => {
    const shell = element.closest(".section-shell") ?? element;
    const inset = element.getBoundingClientRect().top - shell.getBoundingClientRect().top;
    const moveShellTopTo = (top: number) => {
      const bounds = shell.getBoundingClientRect();
      window.scrollTo({ behavior: "instant", top: window.scrollY + bounds.top - top });
    };
    moveShellTopTo(window.innerHeight - Math.max(2, inset / 2));
    await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
    const partiallyVisibleState = element.getAttribute("data-motion-state");
    const partiallyVisibleTop = shell.getBoundingClientRect().top;
    const innerTop = element.getBoundingClientRect().top;

    moveShellTopTo(window.innerHeight + 2);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    return {
      finalState: element.getAttribute("data-motion-state"),
      finalTop: shell.getBoundingClientRect().top,
      partiallyVisibleState,
      partiallyVisibleTop,
      innerTop
    };
  });

  expect(result.partiallyVisibleTop).toBeLessThan(900);
  expect(result.innerTop).toBeGreaterThanOrEqual(900);
  expect(result.partiallyVisibleState).not.toBe("prepared");
  expect(result.finalTop).toBeGreaterThanOrEqual(900);
  expect(result.finalState).toBe("prepared");
});

test("returning to a visible document does not replay the current section", async ({ page }) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundary = page.locator('[data-motion-boundary][data-motion-replay="true"]').nth(1);
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");

  const states = await boundary.evaluate(async (element) => {
    const observedStates: string[] = [];
    const observer = new MutationObserver(() => {
      observedStates.push(element.getAttribute("data-motion-state") ?? "");
    });
    observer.observe(element, { attributeFilter: ["data-motion-state"], attributes: true });
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    observer.disconnect();
    return observedStates;
  });

  expect(states).toEqual([]);
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
});

test("height-only viewport changes do not replay the current section", async ({ page }) => {
  await openPublicHome(page, "en", 1200, 900);
  const boundary = page.locator('[data-motion-boundary][data-motion-replay="true"]').nth(1);
  await boundary.scrollIntoViewIfNeeded();
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
  await boundary.evaluate((element) => {
    const browserWindow = window as typeof window & { __taskedinResizeBoundaryStates?: string[] };
    browserWindow.__taskedinResizeBoundaryStates = [];
    new MutationObserver(() => {
      browserWindow.__taskedinResizeBoundaryStates?.push(
        element.getAttribute("data-motion-state") ?? ""
      );
    }).observe(element, { attributeFilter: ["data-motion-state"], attributes: true });
  });

  await page.setViewportSize({ height: 850, width: 1200 });
  await expect(boundary).toHaveAttribute("data-motion-state", "revealed");
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __taskedinResizeBoundaryStates?: string[] })
          .__taskedinResizeBoundaryStates ?? []
    )
  ).toEqual([]);
});

test("fast scrolling cannot strand content-visibility sections in the hidden prepared state", async ({
  page
}) => {
  await openPublicHome(page, "en", 390, 844);
  const boundaries = [
    ".home-section--app_store_links--mobileShowcase [data-motion-boundary]",
    ".home-section--company_profile_download--default [data-motion-boundary]"
  ].map((selector) => page.locator(selector).first());

  for (const boundary of boundaries) {
    await expect(boundary).toHaveAttribute("data-motion-state", "prepared");
  }

  await page.evaluate(() =>
    window.scrollTo({ behavior: "instant", top: document.documentElement.scrollHeight })
  );

  for (const boundary of boundaries) {
    await expect(boundary).toHaveAttribute("data-motion-state", "visible", {
      timeout: 1_500
    });
  }
});

test("motion enhancement uses observer geometry without synchronous boundary layout reads", async ({
  page
}) => {
  await page.addInitScript(() => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    const browserWindow = window as typeof window & {
      __taskedinMotionBoundaryLayoutReads?: number;
    };
    browserWindow.__taskedinMotionBoundaryLayoutReads = 0;
    HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
      if (this.hasAttribute("data-motion-boundary")) {
        browserWindow.__taskedinMotionBoundaryLayoutReads =
          (browserWindow.__taskedinMotionBoundaryLayoutReads ?? 0) + 1;
      }
      return original.call(this);
    };
  });

  await openPublicHome(page, "en", 1200, 900);
  await expect(page.locator("html")).toHaveAttribute("data-motion-controller-ready", "true");
  const boundaries = page.locator("[data-motion-boundary]");
  expect(await boundaries.count()).toBeGreaterThan(0);
  expect(
    await page.locator('[data-motion-boundary][data-motion-enhanced="true"]').count()
  ).toBeGreaterThan(0);
  await expect(page.locator("[data-motion-boundary]:not([data-motion-enhanced])")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { __taskedinMotionBoundaryLayoutReads?: number })
          .__taskedinMotionBoundaryLayoutReads ?? 0
    )
  ).toBe(0);
});

test("reduced motion disables rotation, autoplay, and motion hiding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPublicHome(page, "en", 390, 900);

  const compactItems = page.locator(
    ".home-section--cards_grid--featuresWheelV2 .features-wheel-compact-stack__item"
  );
  const { home } = await publishedHome(page, "en");
  await expect(compactItems).toHaveCount(publishedWheelCount(home));
  await expect(compactItems.first()).toHaveCSS("position", "relative");
  await expect(compactItems.first()).toHaveCSS("transform", "none");
  await expect(compactItems.first()).toHaveCSS("filter", "none");

  await openPublicHome(page, "en", 1440);

  const managedText = page.locator(".home-hero__headline [data-managed-text-mode]");
  const managedMeasure = managedText.locator(".cms-managed-text__measure").first();
  await expect(managedText).toHaveAttribute("data-managed-text-mode", "stable");
  const stablePhrase = await managedMeasure.textContent();
  await page.waitForTimeout(2_200);
  await expect(managedMeasure).toHaveText(stablePhrase ?? "");
  const autoplayStates = await page
    .locator("[data-autoplay-state]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-autoplay-state")));
  expect(autoplayStates.length).toBeGreaterThan(0);
  expect(new Set(autoplayStates)).toEqual(new Set(["disabled"]));
  expect(
    await page
      .locator("[data-motion-boundary]")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("data-motion-enhanced") === "false")
      )
  ).toBe(true);
  await expectCompletePublicHomeComposition(page);
});

for (const language of publicHomeLanguages) {
  test(`${language} Home remains complete and readable without JavaScript`, async ({
    baseURL,
    browser
  }) => {
    for (const width of [390, 1440] as const) {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { height: 900, width }
      });
      const page = await context.newPage();
      try {
        const response = await page.goto(`${baseURL}${homePath(language)}`, {
          waitUntil: "domcontentloaded"
        });
        expect(response?.ok()).toBe(true);
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await expect(page.locator("html")).toHaveAttribute("dir", homeDirection(language));
        await expectCompletePublicHomeComposition(page);
        await expect(page.locator(".home-hero__headline")).not.toContainText("[");
        await expect(page.locator(".home-hero .home-widget__actions a")).toHaveCount(2);
        await expect(page.locator(".shell-marketing-banner")).toBeVisible();
        if (width >= 840) {
          await expect(page.locator(".shell-nav--responsive a").first()).toBeVisible();
        }
        const { home, path } = await publishedHome(page, language);
        const showcase = page.locator(".home-showcase-rail .home-carousel:visible");
        await expect(showcase).toHaveCount(1);
        await expect(showcase).toBeVisible();
        await expect(showcase.locator(".home-card").first()).toBeVisible();
        await expect(showcase.locator(`a[href="${path("features")}"]`).first()).toBeVisible();
        await expect(page.locator(".home-showcase-rail .home-carousel__autoplay")).toHaveCount(0);
        const immersiveWheel = page.locator('[data-feature-wheel-variant="immersive"]');
        await expect(immersiveWheel).toHaveAttribute("data-feature-wheel-ready", "false");
        // The interactive tree may be in a pending React stream container.
        // Both widths need the same complete list without a relocation script.
        const staticWheel = page.locator("main noscript .features-wheel-noscript");
        await expect(staticWheel).toBeVisible();
        await expect(staticWheel.locator("article")).toHaveCount(publishedWheelCount(home));
        await expect(staticWheel.getByRole("tablist")).toBeHidden();
        await expect(immersiveWheel).toBeHidden();
        const solutions = page.locator("main noscript .home-solutions-static");
        await expect(solutions).toBeVisible();
        await expect(solutions.locator("article").first()).toBeVisible();
        await expect(solutions.getByRole("tablist")).toBeHidden();
        await expect(page.locator(".home-tabs__panel[aria-hidden='true']")).toHaveCount(0);
        await expect(page.locator(".home-faq__answer[hidden]")).toHaveCount(0);
        await expect(page.locator("footer.shell-footer")).toBeVisible();
        await expectNoHorizontalOverflow(page);
      } finally {
        await context.close();
      }
    }
  });
}
