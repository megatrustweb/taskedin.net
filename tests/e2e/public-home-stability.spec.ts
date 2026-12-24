import { expect, test, type Locator } from "@playwright/test";
import { expectPlanModes, expectQuoteDialog, settlePricingControl } from "./helpers/public-pricing";

import {
  expectNoHorizontalOverflow,
  openPublicHome,
  publicHomeLanguages,
  publicHomeWidths
} from "./helpers/public-home";

async function expectCardSpacing(cards: Locator) {
  const geometry = await cards.evaluateAll((nodes: HTMLElement[]) =>
    nodes.map((card) => {
      // Layout offsets ignore the reveal animation's temporary transform.
      const gaps = (items: HTMLElement[]) =>
        items.slice(1).map((item, index) => {
          const previous = items[index]!;
          return item.offsetTop - previous.offsetTop - previous.offsetHeight;
        });
      const body = Array.from(
        card.querySelectorAll<HTMLElement>(
          ":scope > :is(.home-pricing__card-header, .home-pricing__price-slot, .home-pricing__quote-slot, .home-pricing__features)"
        )
      ).filter((item) => item.offsetHeight > 0);
      const features = Array.from(
        card.querySelectorAll<HTMLElement>(".home-pricing__features > ul > li")
      );
      const primary = card.querySelector<HTMLElement>(":scope > .cms-link");
      const footer =
        card.querySelector<HTMLElement>(":scope > div:last-child:has(> .cms-link)") ?? primary;
      const modules = card.querySelector<HTMLElement>(".home-pricing__modules");
      const content = body.at(-1);
      const last = modules ?? content;
      return {
        top: card.offsetTop,
        primaryBottom: primary ? primary.offsetTop + primary.offsetHeight : null,
        sectionGaps: gaps(body),
        moduleGap:
          modules && content ? modules.offsetTop - content.offsetTop - content.offsetHeight : null,
        featureGaps: gaps(features),
        actionGap: primary && last ? primary.offsetTop - last.offsetTop - last.offsetHeight : null,
        bottom: footer
          ? card.clientHeight -
            footer.offsetTop -
            footer.offsetHeight -
            parseFloat(getComputedStyle(card).paddingBlockEnd)
          : null
      };
    })
  );
  for (const card of geometry) {
    for (const gap of card.sectionGaps) expect(Math.abs(gap - 18)).toBeLessThanOrEqual(1);
    for (const gap of card.featureGaps) expect(Math.abs(gap - 13)).toBeLessThanOrEqual(1);
    if (card.moduleGap !== null) expect(card.moduleGap).toBeGreaterThanOrEqual(17);
    if (card.actionGap !== null) expect(card.actionGap).toBeGreaterThanOrEqual(17);
    // A secondary trial link reserves a row beneath all primary buttons in its row.
    if (card.bottom !== null) {
      const peers = geometry.filter((peer) => peer.top === card.top && peer.bottom !== null);
      const smallestGap = Math.min(...peers.map((peer) => peer.bottom!));
      expect(Math.abs(smallestGap)).toBeLessThanOrEqual(1);
      if (card.primaryBottom !== null) {
        for (const peer of peers) {
          if (peer.primaryBottom !== null)
            expect(Math.abs(card.primaryBottom - peer.primaryBottom)).toBeLessThanOrEqual(1);
        }
      }
    }
  }
}

for (const language of publicHomeLanguages) {
  for (const width of publicHomeWidths) {
    test(`${language} at ${width}px preserves pricing geometry during plan interactions`, async ({
      page
    }, testInfo) => {
      await openPublicHome(page, language, width, 900);
      const pricing = page.locator(".home-pricing");
      const { cards, toggle, quotes, priced, hasPrices } = await expectPlanModes(pricing);
      await cards.first().scrollIntoViewIfNeeded();
      await expectCardSpacing(cards);
      if (!hasPrices) {
        const heights = () =>
          cards.evaluateAll((nodes) =>
            nodes.map((node) => Math.round(node.getBoundingClientRect().height))
          );
        const before = await heights();
        await expectQuoteDialog(page, quotes.first());
        expect(await heights()).toEqual(before);
        await expectCardSpacing(cards);
        await expectNoHorizontalOverflow(page);
        await pricing.screenshot({
          path: testInfo.outputPath(`pricing-${language}-${width}.png`)
        });
        return;
      }
      await toggle.scrollIntoViewIfNeeded();
      await toggle.locator("button").last().click();
      await expect(toggle).toHaveAttribute("data-period", "yearly");

      await cards.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
      await settlePricingControl(toggle.locator("button").first());
      const toggleBox = await toggle.boundingBox();
      expect(toggleBox!.y).toBeGreaterThan(900 / 4);
      expect(toggleBox!.y + toggleBox!.height).toBeLessThan((900 * 3) / 4);
      const counter = priced.locator(".pricing-price-counter").first();
      await counter.evaluate((node) => node.setAttribute("data-test-counter-identity", "retained"));
      const measure = async () => ({
        amounts: await priced
          .locator(".pricing-price-counter")
          .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-pricing-amount"))),
        cards: await cards.evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect();
            return {
              height: Math.round(rect.height),
              children: [...node.children].map((child) => {
                const box = child.getBoundingClientRect();
                const style = getComputedStyle(child);
                return {
                  className: child.className,
                  height: box.height,
                  top: box.top - rect.top,
                  minHeight: style.minHeight,
                  flex: style.flex
                };
              })
            };
          })
        ),
        scrollY: await page.evaluate(() => window.scrollY),
        toggleBox: await toggle.boundingBox()
      });
      const initial = await measure();
      for (const [index, period] of [
        [0, "monthly"],
        [1, "yearly"]
      ] as const) {
        await toggle.locator("button").nth(index).click();
        await expect(toggle).toHaveAttribute("data-period", period);
        await page.waitForTimeout(500);
        const after = await measure();
        await expectCardSpacing(cards);
        await testInfo.attach(`pricing-${period}-geometry`, {
          body: JSON.stringify({ initial, after }),
          contentType: "application/json"
        });
        if (period === "monthly") expect(after.amounts).not.toEqual(initial.amounts);
        expect(after.cards.map(({ height }) => height)).toEqual(
          initial.cards.map(({ height }) => height)
        );
        expect(Math.abs(after.scrollY - initial.scrollY)).toBeLessThanOrEqual(1);
        for (const card of await priced.all()) {
          await expect(card.locator(".pricing-price-counter")).toHaveCount(1);
          await expect(card.locator('.home-pricing__price[data-active="false"]')).toBeHidden();
          await expect(card.locator('.home-pricing__price[data-active="false"]')).toHaveAttribute(
            "aria-hidden",
            "true"
          );
          await expect(card.locator(":scope > .cms-link")).toBeVisible();
          await expect(
            card.locator(
              ":scope > .cms-link:last-child, :scope > .cms-link + [data-plan-trial]:last-child > a.cms-link"
            )
          ).toBeVisible();
        }
        await expect(counter).toHaveAttribute("data-test-counter-identity", "retained");
      }
      await expectNoHorizontalOverflow(page);
      await pricing.screenshot({
        path: testInfo.outputPath(`pricing-${language}-${width}.png`)
      });
    });
  }
}

type LateHeroSample = {
  opacity: number;
  bootstrap: string;
  controllerReady: boolean;
  enhanced: string;
  state: string;
};

test("late hydration preserves Hero content already revealed by the bootstrap fallback", async ({
  page
}, testInfo) => {
  let releaseScripts: Promise<void> | undefined;
  await page.route("**/_next/**", async (route) => {
    if (route.request().resourceType() === "script") {
      releaseScripts ??= new Promise((resolve) => setTimeout(resolve, 4_500));
      await releaseScripts;
    }
    await route.continue();
  });
  await page.addInitScript(() => {
    const state = window as typeof window & {
      __homeLateHeroSamples?: Array<{
        opacity: number;
        bootstrap: string;
        controllerReady: boolean;
        state: string;
      }>;
    };
    state.__homeLateHeroSamples = [];
    const observe = () => {
      const media = document.querySelector<HTMLElement>(".home-hero__device--browser");
      const boundary = media?.closest<HTMLElement>("[data-motion-boundary]");
      if (media && boundary)
        state.__homeLateHeroSamples?.push({
          opacity: Number.parseFloat(getComputedStyle(media).opacity),
          bootstrap: document.documentElement.dataset.motionBootstrap ?? "",
          controllerReady: document.documentElement.dataset.motionControllerReady === "true",
          state: boundary.dataset.motionState ?? ""
        });
      requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe);
  });
  await openPublicHome(page, "en", 1440, 900);
  await expect(page.locator("html")).toHaveAttribute("data-motion-controller-ready", "true");
  const boundary = page.locator(".home-hero").locator("xpath=ancestor::*[@data-motion-boundary]");
  await expect(boundary).toHaveAttribute("data-motion-enhanced", "true");
  await expect(page.locator("html")).toHaveAttribute("data-motion-controller-ready", "true");
  await page.waitForTimeout(3_600);
  const samples = await page.evaluate(
    () =>
      (
        window as typeof window & {
          __homeLateHeroSamples?: Array<{
            opacity: number;
            bootstrap: string;
            controllerReady: boolean;
            state: string;
          }>;
        }
      ).__homeLateHeroSamples ?? []
  );
  await testInfo.attach("late-hero-states", {
    body: JSON.stringify(samples),
    contentType: "application/json"
  });
  // The server already marks the hero as enhanced. Track actual controller
  // readiness to distinguish the bootstrap fallback from hydrated content.
  const fallbackVisible = samples.findIndex(
    ({ opacity, bootstrap, controllerReady, state }) =>
      opacity >= 0.99 && bootstrap === "disabled" && !controllerReady && state === "hero-revealed"
  );
  expect(fallbackVisible).toBeGreaterThanOrEqual(0);
  expect(samples.slice(fallbackVisible).some(({ controllerReady }) => controllerReady)).toBe(true);
  expect(samples.slice(fallbackVisible).every(({ opacity }) => opacity >= 0.99)).toBe(true);
});
