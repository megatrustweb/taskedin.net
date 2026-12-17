import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  capabilityAuraPosition,
  capabilityBorderGlowOpacity,
  capabilityIndexForKey,
  capabilityStackTarget,
  CapabilitySelector
} from "./capability-selector.client";
import { CardCarousel } from "./card-carousel.client";
import {
  carouselAutoplayInterval,
  carouselArrowGlyphs,
  carouselEdgeAlignmentDelta,
  carouselIndexForKey,
  carouselLogicalIndex,
  carouselMiddleIndex,
  nearestCarouselPhysicalIndex,
  carouselSelection,
  carouselScrollSettleSource,
  carouselScrollSourceAfterAutoplayToggle,
  carouselStoppedAfterInteraction,
  instantCarouselScroll,
  closestCarouselSlideIndex,
  nextCarouselIndex,
  recenteredCarouselPhysicalIndex,
  shouldInitializeCarousel,
  shouldScrollCarousel,
  shouldRenderAutoplayControl
} from "./carousel-navigation";
import { FaqAccordion, faqControlIds, nextAccordionState } from "./faq-accordion.client";
import { featureWheelCompactStackShouldSchedule } from "./feature-wheel-compact-stack.client";
import { IntegrationOrbit } from "./integration-orbit.client";
import {
  initialReplayMotionBoundaryState,
  isStaticAuthoringPreview,
  motionBoundaryActivation,
  replayMotionBoundaryState,
  shouldPrepareMotionBoundary
} from "./motion-boundary-state";
import { MotionBoundary } from "./motion-boundary";
import {
  phraseIndexAtElapsed,
  phraseEnhancementMode,
  phraseMotionStates,
  phraseRotationForTranslation,
  RotatingPhrases
} from "./rotating-phrases.client";
import {
  SolutionTabs,
  solutionSlideIndex,
  solutionSlideIndexForKey,
  solutionSlideMotionForKey,
  stableTabIds,
  tabIndexForKey,
  tabPanelAccessibility,
  tabPanelState
} from "./solution-tabs.client";
import { carouselLabels, solutionTabItemLabel } from "./interaction-labels";
import { shouldMeasureSolutionTabIndicator } from "./use-solution-tab-indicator.client";

const motionProps = {
  intensity: 100,
  sectionMotion: "interactive" as const
};

describe("Home progressive-enhancement islands", () => {
  it("keeps motion static only inside an explicit authoring preview", () => {
    expect(
      isStaticAuthoringPreview({
        closest: (selector: string) =>
          selector === '[data-admin-preview-static-motion="true"]' ? ({} as Element) : null
      })
    ).toBe(true);
    expect(isStaticAuthoringPreview({ closest: () => null })).toBe(false);
  });

  it("prepares only below-viewport motion content when policy and observers permit", () => {
    expect(
      shouldPrepareMotionBoundary({
        motionEnabled: true,
        observerAvailable: true,
        top: 801,
        viewportHeight: 800
      })
    ).toBe(true);
    for (const candidate of [
      { motionEnabled: false, observerAvailable: true, top: 801, viewportHeight: 800 },
      { motionEnabled: true, observerAvailable: false, top: 801, viewportHeight: 800 },
      { motionEnabled: true, observerAvailable: true, top: 200, viewportHeight: 800 }
    ]) {
      expect(shouldPrepareMotionBoundary(candidate)).toBe(false);
    }
  });

  it("keeps MotionBoundary SSR visible and on-screen", () => {
    const markup = renderToStaticMarkup(
      <MotionBoundary id="section-one" {...motionProps}>
        <p>Readable before hydration</p>
      </MotionBoundary>
    );

    expect(markup).toContain('data-motion-state="visible"');
    expect(markup).toContain('data-motion-config="100:interactive"');
    expect(markup).not.toContain("data-motion-enhanced");
    expect(markup).toContain("Readable before hydration");
    expect(markup).not.toContain("style=");
    expect(markup).not.toContain("opacity:0");
    expect(markup).not.toContain("visibility:hidden");
  });

  it("keeps the integration orbit complete and static before hydration", () => {
    const markup = renderToStaticMarkup(
      <IntegrationOrbit intensity={45} sectionMotion="interactive">
        <span>All integration nodes</span>
      </IntegrationOrbit>
    );

    expect(markup).toContain('data-orbit-pointer="disabled"');
    expect(markup).toContain('data-orbit-state="static"');
    expect(markup).toContain("All integration nodes");
    expect(markup).not.toContain("opacity:0");
  });

  it("derives replay visibility and entrance direction from the centered viewport band", () => {
    expect(motionBoundaryActivation({ bottom: 1_200, top: 900, viewportHeight: 800 })).toEqual({
      direction: "down",
      intersects: false
    });
    expect(motionBoundaryActivation({ bottom: 80, top: -300, viewportHeight: 800 })).toEqual({
      direction: "up",
      intersects: false
    });
    expect(motionBoundaryActivation({ bottom: 700, top: 500, viewportHeight: 800 })).toEqual({
      direction: "down",
      intersects: true
    });
    expect(motionBoundaryActivation({ bottom: 300, top: 100, viewportHeight: 800 })).toEqual({
      direction: "up",
      intersects: true
    });
  });

  it("derives the initial replay state from an observer entry without a synchronous layout read", () => {
    expect(
      initialReplayMotionBoundaryState({ bottom: 1_200, top: 900, viewportHeight: 800 })
    ).toEqual({ direction: "down", intersects: false, state: "prepared" });
    expect(
      initialReplayMotionBoundaryState({ bottom: 700, top: 500, viewportHeight: 800 })
    ).toEqual({ direction: "down", intersects: true, state: "revealed" });
    expect(
      initialReplayMotionBoundaryState({ bottom: 80, top: -300, viewportHeight: 800 })
    ).toEqual({ direction: "up", intersects: false, state: "visible" });
    expect(initialReplayMotionBoundaryState({ bottom: 0, top: 0, viewportHeight: 800 })).toEqual({
      direction: "down",
      intersects: false,
      state: "prepared"
    });
  });

  it("keeps below-fold geometry dormant until its island reaches the viewport", () => {
    expect(shouldMeasureSolutionTabIndicator(true, false)).toBe(false);
    expect(shouldMeasureSolutionTabIndicator(true, true)).toBe(true);
    expect(shouldInitializeCarousel({ cardCount: 3, inViewport: false, ready: true })).toBe(false);
    expect(shouldInitializeCarousel({ cardCount: 3, inViewport: true, ready: true })).toBe(true);
    expect(featureWheelCompactStackShouldSchedule({ inViewport: false, motionEnabled: true })).toBe(
      false
    );
    expect(featureWheelCompactStackShouldSchedule({ inViewport: true, motionEnabled: true })).toBe(
      true
    );
  });

  it("animates downward entrances, reveals upward entrances instantly, and rearms below", () => {
    const viewportHeight = 800;
    const downEntry = replayMotionBoundaryState({
      bottom: 700,
      isIntersecting: true,
      scrollDirection: "down",
      top: 500,
      viewportHeight
    });
    const aboveAfterDown = replayMotionBoundaryState({
      bottom: 80,
      isIntersecting: false,
      scrollDirection: "down",
      top: -300,
      viewportHeight
    });
    const upEntry = replayMotionBoundaryState({
      bottom: 300,
      isIntersecting: true,
      scrollDirection: "up",
      top: 100,
      viewportHeight
    });
    const belowAfterUp = replayMotionBoundaryState({
      bottom: 1_200,
      isIntersecting: false,
      scrollDirection: "up",
      top: 900,
      viewportHeight
    });
    const replayedDownEntry = replayMotionBoundaryState({
      bottom: 700,
      isIntersecting: true,
      scrollDirection: "down",
      top: 500,
      viewportHeight
    });

    expect([downEntry, aboveAfterDown, upEntry, belowAfterUp, replayedDownEntry]).toEqual([
      "revealed",
      "visible",
      "visible",
      "prepared",
      "revealed"
    ]);
  });

  it("keeps a replay boundary visible until it has moved fully below the viewport", () => {
    expect(
      replayMotionBoundaryState({
        bottom: 1_150,
        isIntersecting: false,
        scrollDirection: "up",
        top: 750,
        viewportHeight: 800
      })
    ).toBe("visible");
    expect(
      replayMotionBoundaryState({
        bottom: 1_200,
        isIntersecting: false,
        scrollDirection: "up",
        top: 800,
        viewportHeight: 800
      })
    ).toBe("prepared");
  });

  it("keeps a partially visible downward replay boundary visible until it was explicitly armed", () => {
    expect(
      replayMotionBoundaryState({
        bottom: 1_150,
        isIntersecting: false,
        scrollDirection: "down",
        top: 750,
        viewportHeight: 800
      })
    ).toBe("visible");
  });

  it("does not replay a visible boundary after a rapid reversal before it moved fully below", () => {
    const upwardState = replayMotionBoundaryState({
      armed: false,
      bottom: 1_150,
      currentState: "revealed",
      isIntersecting: false,
      scrollDirection: "up",
      top: 750,
      viewportHeight: 800
    });
    const reversedDownState = replayMotionBoundaryState({
      armed: false,
      bottom: 700,
      currentState: upwardState,
      isIntersecting: true,
      scrollDirection: "down",
      top: 500,
      viewportHeight: 800
    });

    expect([upwardState, reversedDownState]).toEqual(["visible", "visible"]);
  });

  it("rearms only when fully below and then replays on the next downward activation", () => {
    const preparedState = replayMotionBoundaryState({
      armed: false,
      bottom: 1_200,
      currentState: "visible",
      isIntersecting: false,
      scrollDirection: "up",
      top: 800,
      viewportHeight: 800
    });
    const replayedState = replayMotionBoundaryState({
      armed: true,
      bottom: 700,
      currentState: preparedState,
      isIntersecting: true,
      scrollDirection: "down",
      top: 500,
      viewportHeight: 800
    });

    expect([preparedState, replayedState]).toEqual(["prepared", "revealed"]);
  });

  it("starts the Device Hero on first paint without waiting for hydration or the safety timer", () => {
    const early = renderToStaticMarkup(
      <MotionBoundary id="hero" immediateEntrance stagedEntrance paintHero {...motionProps}>
        Device Hero
      </MotionBoundary>
    );
    expect(early).toContain('data-motion-state="hero-revealed"');
    expect(early).toContain('data-motion-enhanced="true"');
    expect(early).toContain("--hero-media-delay:calc(1200ms / var(--hero-time-divisor, 1))");
    expect(early).not.toContain("hero-prepared");
  });

  it("declares the staged Hero prepared before enhancement while retaining complete SSR content", () => {
    const hero = renderToStaticMarkup(
      <MotionBoundary id="hero" immediateEntrance stagedEntrance {...motionProps}>
        <p>Complete Hero content</p>
      </MotionBoundary>
    );
    const section = renderToStaticMarkup(
      <MotionBoundary id="section-two" replayOnScroll {...motionProps}>
        <p>Replay section content</p>
      </MotionBoundary>
    );

    expect(hero).toContain('data-motion-staged="true"');
    expect(hero).toContain('data-motion-state="hero-prepared"');
    expect(hero).not.toContain('data-motion-state="visible"');
    expect(hero).toContain("Complete Hero content");
    expect(section).toContain('data-motion-replay="true"');
    expect(section).toContain('data-motion-state="visible"');
    expect(section).toContain("Replay section content");
  });

  it("marks only an explicitly requested entrance as immediate", () => {
    const immediate = renderToStaticMarkup(
      <MotionBoundary id="hero" immediateEntrance {...motionProps}>
        <p>Hero content</p>
      </MotionBoundary>
    );
    const deferred = renderToStaticMarkup(
      <MotionBoundary id="section-two" {...motionProps}>
        <p>Deferred content</p>
      </MotionBoundary>
    );

    expect(immediate).toContain('data-motion-entrance="immediate"');
    expect(deferred).toContain('data-motion-entrance="deferred"');
  });

  it.each([
    [0, 0],
    [1499, 0],
    [1500, 1],
    [3499, 1],
    [3500, 2],
    [5499, 2],
    [5500, 3],
    [7499, 3],
    [7500, 0],
    [7999, 0],
    [8000, 0]
  ] as const)("maps phrase elapsed time %ims to slot %i", (elapsed, expected) => {
    expect(phraseIndexAtElapsed(elapsed, 4)).toBe(expected);
  });

  it("renders every phrase in SSR and keeps a one-phrase sequence stable", () => {
    const rotating = renderToStaticMarkup(
      <RotatingPhrases
        {...motionProps}
        phrases={["Phrase one", "Phrase two", "Phrase three", "Phrase four"]}
        widgetId="hero-one"
      />
    );
    const stable = renderToStaticMarkup(
      <RotatingPhrases {...motionProps} phrases={["Only phrase"]} widgetId="hero-stable" />
    );

    for (const phrase of ["Phrase one", "Phrase two", "Phrase three", "Phrase four"]) {
      expect(rotating).toContain(phrase);
    }
    expect(phraseRotationForTranslation(68)).toEqual({ enter: -88, exit: 88 });
    expect(phraseRotationForTranslation(17)).toEqual({ enter: -22, exit: 22 });
    expect(phraseRotationForTranslation(0)).toEqual({ enter: 0, exit: 0 });
    expect(rotating).toMatch(/^<span/);
    expect(rotating).toContain("--phrase-enter-rotation:-88deg");
    expect(rotating).toContain("--phrase-exit-rotation:88deg");
    expect(rotating).toContain('aria-live="off"');
    expect(rotating).toContain('data-phrases-mode="stable"');
    expect(rotating).toContain('data-phrase-state="stable"');
    expect(rotating.match(/data-phrase-state="suppressed"/g)).toHaveLength(3);
    expect(rotating).not.toContain('aria-live="polite"');
    expect(rotating).not.toContain('home-rotating-phrases__visual" aria-hidden');
    expect(rotating).not.toContain('hidden=""');
    expect(stable.match(/Only phrase/g)).toHaveLength(1);
    expect(stable).not.toContain("setInterval");
  });

  it("keeps one phrase layout-stable before enhancement and exposes distinct motion tracks after it", () => {
    expect(phraseEnhancementMode(false, "running", 4, false)).toBe("stable");
    expect(phraseEnhancementMode(true, "disabled", 4, true)).toBe("stable");
    expect(phraseEnhancementMode(true, "running", 4, false)).toBe("stable");
    expect(phraseEnhancementMode(true, "running", 4, true)).toBe("rotating");
    expect(phraseEnhancementMode(true, "paused", 4, true)).toBe("rotating");
    expect(phraseEnhancementMode(true, "running", 1, true)).toBe("stable");
    expect(phraseMotionStates(1, null, 4, "stable")).toEqual([
      "suppressed",
      "stable",
      "suppressed",
      "suppressed"
    ]);
    expect(phraseMotionStates(1, 0, 4, "rotating")).toEqual([
      "outgoing",
      "active",
      "upcoming",
      "upcoming"
    ]);
    expect(phraseMotionStates(1, null, 4, "rotating")).toEqual([
      "upcoming",
      "active",
      "upcoming",
      "upcoming"
    ]);
  });

  it("calculates wrap/clamp and logical RTL carousel navigation", () => {
    expect(nextCarouselIndex(0, -1, 3, true)).toBe(2);
    expect(nextCarouselIndex(2, 1, 3, true)).toBe(0);
    expect(nextCarouselIndex(0, -1, 3, false)).toBe(0);
    expect(nextCarouselIndex(2, 1, 3, false)).toBe(2);
    expect(nextCarouselIndex(5, 1, 6, true)).toBe(0);
    expect(nextCarouselIndex(0, -1, 6, true)).toBe(5);
    expect(carouselIndexForKey(1, "ArrowRight", 3, "ltr")).toBe(2);
    expect(carouselIndexForKey(1, "ArrowRight", 3, "rtl")).toBe(0);
    expect(carouselIndexForKey(1, "ArrowLeft", 3, "rtl")).toBe(2);
    expect(carouselIndexForKey(1, "Home", 3, "rtl")).toBe(0);
    expect(carouselIndexForKey(1, "End", 3, "ltr")).toBe(2);
    expect(carouselArrowGlyphs("ltr")).toEqual({ next: "›", previous: "‹" });
    expect(carouselArrowGlyphs("rtl")).toEqual({ next: "‹", previous: "›" });
  });

  it("aligns edge-based carousel slides inside their shadow-safe inset", () => {
    expect(carouselEdgeAlignmentDelta(100, 120, 20, "ltr")).toBe(0);
    expect(carouselEdgeAlignmentDelta(100, 130, 20, "ltr")).toBe(10);
    expect(carouselEdgeAlignmentDelta(500, 480, 20, "rtl")).toBe(0);
    expect(carouselEdgeAlignmentDelta(500, 470, 20, "rtl")).toBe(-10);
  });

  it("announces manual carousel changes without announcing autoplay loops", () => {
    const initial = { activeIndex: 0, announcementIndex: null };
    expect(carouselSelection(initial, 1, "autoplay")).toEqual({
      activeIndex: 1,
      announcementIndex: null
    });
    expect(carouselSelection(initial, 2, "manual")).toEqual({
      activeIndex: 2,
      announcementIndex: 2
    });
    expect(shouldRenderAutoplayControl(false, true, "playing")).toBe(false);
    expect(shouldRenderAutoplayControl(true, false, "playing")).toBe(false);
    expect(shouldRenderAutoplayControl(true, true, "disabled")).toBe(false);
    for (const state of ["paused", "playing", "stopped"] as const) {
      expect(shouldRenderAutoplayControl(true, true, state)).toBe(true);
    }
    expect(shouldScrollCarousel(false, 0, 1)).toBe(false);
    expect(shouldScrollCarousel(true, 0, 0)).toBe(false);
    expect(shouldScrollCarousel(true, 0, 1)).toBe(true);
  });

  it("stops autoplay for pointer, navigation, and settled manual-scroll intent only", () => {
    for (const source of ["pointer", "manual-navigation", "manual-scroll"] as const) {
      expect(carouselStoppedAfterInteraction(false, true, source)).toBe(true);
    }
    expect(carouselStoppedAfterInteraction(false, true, "transient-pause")).toBe(false);
    expect(carouselStoppedAfterInteraction(true, true, "transient-pause")).toBe(true);
    expect(carouselStoppedAfterInteraction(false, false, "pointer")).toBe(false);
  });

  it("reclassifies an in-flight manual settle when explicit Play resumes autoplay", () => {
    expect(carouselScrollSourceAfterAutoplayToggle(true)).toBe("autoplay");
    expect(carouselScrollSourceAfterAutoplayToggle(false)).toBeNull();
  });

  it("settles direct rail scrolling without recursively settling programmatic movement", () => {
    expect(carouselScrollSettleSource(null)).toBe("manual");
    expect(carouselScrollSettleSource("manual")).toBeNull();
    expect(carouselScrollSettleSource("autoplay")).toBeNull();
  });

  it("prioritizes current-locale CMS control labels over legacy config and built-ins", () => {
    expect(
      carouselLabels(
        "en",
        { carouselLabel: "Legacy config carousel", nextLabel: "Legacy next" },
        {
          autoplayStartLabel: "Resume showcase",
          autoplayStopLabel: "Pause showcase",
          carouselLabel: "Taskedin capability showcase",
          nextLabel: "Next capability",
          previousLabel: "Previous capability",
          slideLabel: "Capability"
        }
      )
    ).toEqual({
      carousel: "Taskedin capability showcase",
      next: "Next capability",
      previous: "Previous capability",
      slide: "Capability",
      start: "Resume showcase",
      stop: "Pause showcase"
    });
    expect(carouselLabels("ar", {}, {})).toMatchObject({
      carousel: "عرض شرائح",
      next: "التالي",
      previous: "السابق"
    });
  });

  it("keeps infinite-loop indexes in the middle copy and magnetizes to the nearest start edge", () => {
    expect(carouselLogicalIndex(7, 5)).toBe(2);
    expect(carouselLogicalIndex(-1, 5)).toBe(4);
    expect(carouselMiddleIndex(2, 5)).toBe(7);
    expect(recenteredCarouselPhysicalIndex(2, 5)).toBe(7);
    expect(recenteredCarouselPhysicalIndex(7, 5)).toBe(7);
    expect(recenteredCarouselPhysicalIndex(12, 5)).toBe(7);
    expect(closestCarouselSlideIndex(100, [14, 88, 174, 258])).toBe(1);
    expect(closestCarouselSlideIndex(240, [14, 88, 174, 258])).toBe(3);
    expect(closestCarouselSlideIndex(100, [])).toBe(0);
    expect(carouselAutoplayInterval(3500)).toBe(3500);
    expect(carouselAutoplayInterval(Number.NaN)).toBe(6000);
    expect(carouselAutoplayInterval(500)).toBe(3000);
    expect(carouselAutoplayInterval(90_000)).toBe(60_000);
  });

  it("crosses loop boundaries through the adjacent clone instead of rewinding", () => {
    expect(nearestCarouselPhysicalIndex(15, 0, 8)).toBe(16);
    expect(nearestCarouselPhysicalIndex(8, 7, 8)).toBe(7);
    expect(nearestCarouselPhysicalIndex(11, 3, 8)).toBe(11);
    expect(nearestCarouselPhysicalIndex(0, 0, 0)).toBe(0);
  });

  it("normalizes clones instantly without changing inline scroll behavior", () => {
    const observations: Array<{ behavior: ScrollBehavior | undefined; cssBehavior: string }> = [];
    const style = { scrollBehavior: "smooth" };
    const rail = {
      scrollTo: (options: ScrollToOptions) =>
        observations.push({ behavior: options.behavior, cssBehavior: style.scrollBehavior }),
      style
    };

    instantCarouselScroll(rail, 480);
    instantCarouselScroll(rail, -480);
    expect(observations).toEqual([
      { behavior: "instant", cssBehavior: "smooth" },
      { behavior: "instant", cssBehavior: "smooth" }
    ]);
    expect(style.scrollBehavior).toBe("smooth");
  });

  it("renders every carousel card and localized manual controls without misleading SSR autoplay UI", () => {
    const markup = renderToStaticMarkup(
      <CardCarousel
        {...motionProps}
        autoplay
        className="test-rail"
        direction="rtl"
        labels={{
          carousel: "Carousel",
          next: "التالي",
          previous: "السابق",
          slide: "شريحة",
          start: "بدء",
          stop: "إيقاف"
        }}
        widgetId="cards-one"
      >
        <article>Card one</article>
        <article>Card two</article>
        <article>Card three</article>
      </CardCarousel>
    );

    expect(markup).toContain("Card one");
    expect(markup).toContain("Card two");
    expect(markup).toContain("Card three");
    expect(markup).toContain("السابق");
    expect(markup).toContain("التالي");
    expect(markup).not.toContain("إيقاف");
    expect(markup).not.toContain("بدء");
    expect(markup.match(/data-carousel-page=/g)).toHaveLength(3);
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toMatch(/<p class="sr-only" aria-live="polite" aria-atomic="true"><\/p>/);
  });

  it("renders the loop-ready carousel once in SSR with a counter, no dots, and a CTA slot", () => {
    const markup = renderToStaticMarkup(
      <CardCarousel
        {...motionProps}
        autoplay
        autoplayIntervalMs={3500}
        className="test-rail"
        direction="ltr"
        draggable
        footerAction={<a href="/features">See all</a>}
        labels={{
          carousel: "Carousel",
          next: "Next",
          previous: "Previous",
          slide: "Slide",
          start: "Start",
          stop: "Stop"
        }}
        loop
        showCounter
        showPagination={false}
        widgetId="showcase"
      >
        <article>Card one</article>
        <article>Card two</article>
        <article>Card three</article>
      </CardCarousel>
    );

    expect(markup.match(/Card one/g)).toHaveLength(1);
    expect(markup.match(/Card two/g)).toHaveLength(1);
    expect(markup.match(/Card three/g)).toHaveLength(1);
    expect(markup).toContain('data-loop="true"');
    expect(markup).toContain('data-draggable="true"');
    expect(markup).toContain('data-autoplay-interval="3500"');
    expect(markup).toContain("01 / 03");
    expect(markup).toContain('<a href="/features">See all</a>');
    expect(markup).not.toContain("data-carousel-page");
  });

  it("marks the selected Motion Carousel slide and renders localized expanding pill labels", () => {
    const markup = renderToStaticMarkup(
      <CardCarousel
        {...motionProps}
        autoplay
        autoplayIntervalMs={3000}
        className="test-motion-rail"
        direction="ltr"
        draggable
        labels={{
          carousel: "Use cases",
          next: "Next use case",
          previous: "Previous use case",
          slide: "Use case",
          start: "Start",
          stop: "Stop"
        }}
        loop
        variant="motion"
        widgetId="use-cases"
      >
        <article>Card one</article>
        <article>Card two</article>
        <article>Card three</article>
      </CardCarousel>
    );

    expect(markup).toContain('data-carousel-variant="motion"');
    expect(markup).toContain('data-carousel-alignment="center"');
    expect(markup).toContain('data-carousel-active="true"');
    expect(markup).toContain('data-autoplay-interval="3000"');
    expect(markup.match(/class="home-carousel__page-label"/g)).toHaveLength(3);
    expect(markup).toContain("Use case 1");
  });

  it("calculates stable, direction-aware tab selection with wrap and Home/End", () => {
    expect(stableTabIds("solutions / one", 2)).toEqual({
      panelId: "solutions-one-panel-2",
      tabId: "solutions-one-tab-2"
    });
    expect(stableTabIds("9506aea3-f0aa-4677-9078-a847504a6db3", 2)).toEqual({
      panelId: "item-9506aea3-f0aa-4677-9078-a847504a6db3-panel-2",
      tabId: "item-9506aea3-f0aa-4677-9078-a847504a6db3-tab-2"
    });
    expect(tabIndexForKey(0, "ArrowLeft", 3, "ltr")).toBe(2);
    expect(tabIndexForKey(0, "ArrowLeft", 3, "rtl")).toBe(1);
    expect(tabIndexForKey(2, "ArrowRight", 3, "ltr")).toBe(0);
    expect(tabIndexForKey(1, "Home", 3, "rtl")).toBe(0);
    expect(tabIndexForKey(1, "End", 3, "rtl")).toBe(2);
    expect(solutionTabItemLabel("en", {}, "", 0)).toBe("Solution 1");
    expect(solutionTabItemLabel("ar", {}, "", 1)).toBe("الحل 2");
    expect(solutionTabItemLabel("en", { solutionTabFallbackLabel: "Choice" }, "", 2)).toBe(
      "Choice 3"
    );
    expect(solutionTabItemLabel("en", {}, "Named solution", 0)).toBe("Named solution");
    expect(solutionSlideIndex(2, 1, 3)).toBe(0);
    expect(solutionSlideIndex(0, -1, 3)).toBe(2);
    expect(solutionSlideIndexForKey(0, "ArrowRight", 3, "ltr")).toBe(1);
    expect(solutionSlideIndexForKey(0, "ArrowRight", 3, "rtl")).toBe(2);
    expect(solutionSlideIndexForKey(1, "Home", 3, "rtl")).toBe(0);
    expect(solutionSlideIndexForKey(1, "End", 3, "ltr")).toBe(2);
    expect(solutionSlideMotionForKey(2, 0, "ArrowRight", "ltr")).toBe("next");
    expect(solutionSlideMotionForKey(0, 2, "ArrowLeft", "ltr")).toBe("previous");
    expect(solutionSlideMotionForKey(0, 2, "ArrowRight", "rtl")).toBe("previous");
    expect(solutionSlideMotionForKey(2, 0, "ArrowLeft", "rtl")).toBe("next");
  });

  it("renders semantic tabs with every panel visible in no-JavaScript HTML", () => {
    const markup = renderToStaticMarkup(
      <SolutionTabs
        {...motionProps}
        direction="ltr"
        items={[
          {
            content: <a href="/solution-one">Panel one</a>,
            id: "one",
            label: "Solution one",
            slides: [
              { id: "one-slide-1", label: "First image", media: <span>Image one</span> },
              { id: "one-slide-2", label: "Second image", media: <span>Image two</span> }
            ],
            tone: "teal"
          },
          {
            content: <a href="/solution-two">Panel two</a>,
            id: "two",
            label: "Solution two",
            slides: [{ id: "two-slide-1", label: "Third image", media: <span>Image three</span> }],
            tone: "purple"
          }
        ]}
        label="Solutions"
        sliderLabels={{
          carousel: "Solution gallery",
          next: "Next image",
          previous: "Previous image",
          slide: "Image"
        }}
        widgetId="solutions-one"
      />
    );

    expect(markup).toContain('role="tablist"');
    expect(markup.match(/role="tab"/g)).toHaveLength(2);
    expect(markup.match(/role="tabpanel"/g)).toHaveLength(2);
    expect(markup).toContain("Panel one");
    expect(markup).toContain("Panel two");
    expect(markup).toContain("Image one");
    expect(markup).toContain("Image two");
    expect(markup).toContain("Image three");
    expect(markup.match(/data-solution-tone=/g)).toHaveLength(2);
    expect(markup).toContain('data-active-tone="teal"');
    expect(markup).not.toContain("data-tab-motion");
    expect(markup).toContain('data-tab-transition="idle"');
    expect(markup).toContain('class="home-tabs__indicator"');
    expect(markup).toContain('data-slider-enhanced="false"');
    expect(markup).not.toContain("inert");
    expect(markup).not.toContain('hidden=""');
  });

  it("retains outgoing and incoming tab-panel states for a real opacity/transform transition", () => {
    expect(tabPanelState({ activeIndex: 1, enhanced: false, index: 0, previousIndex: 0 })).toBe(
      "visible"
    );
    expect(tabPanelState({ activeIndex: 1, enhanced: true, index: 1, previousIndex: 0 })).toBe(
      "active"
    );
    expect(tabPanelState({ activeIndex: 1, enhanced: true, index: 0, previousIndex: 0 })).toBe(
      "outgoing"
    );
    expect(tabPanelState({ activeIndex: 1, enhanced: true, index: 2, previousIndex: 0 })).toBe(
      "inactive"
    );
    expect(tabPanelAccessibility(false, "visible")).toEqual({
      ariaHidden: undefined,
      inert: false,
      tabIndex: 0
    });
    expect(tabPanelAccessibility(true, "active")).toEqual({
      ariaHidden: undefined,
      inert: false,
      tabIndex: 0
    });
    for (const state of ["outgoing", "inactive"] as const) {
      expect(tabPanelAccessibility(true, state)).toEqual({
        ariaHidden: true,
        inert: true,
        tabIndex: -1
      });
    }
  });

  it("selects capabilities in DOM order and retains every SSR article", () => {
    expect(capabilityIndexForKey(0, "ArrowLeft", 4, "ltr")).toBe(3);
    expect(capabilityIndexForKey(0, "ArrowLeft", 4, "rtl")).toBe(1);
    expect(capabilityIndexForKey(2, "Home", 4, "rtl")).toBe(0);
    expect(capabilityIndexForKey(1, "End", 4, "ltr")).toBe(3);

    const markup = renderToStaticMarkup(
      <CapabilitySelector {...motionProps} direction="ltr" widgetId="capabilities-one">
        <article>Capability one</article>
        <article>Capability two</article>
        <article>Capability three</article>
        <article>Capability four</article>
      </CapabilitySelector>
    );

    expect(markup.match(/<article/g)).toHaveLength(4);
    expect(markup.match(/data-capability-state="expanded"/g)).toHaveLength(1);
    expect(markup.match(/data-capability-state="condensed"/g)).toHaveLength(3);
    expect(markup).toContain('data-capability-active-index="0"');
    expect(markup).toContain("--capability-condensed-space:390px");
    expect(markup).not.toContain('hidden=""');
  });

  it("bounds the capability aura inside its interactive card", () => {
    const bounds = { height: 300, left: 100, top: 50, width: 500 };

    expect(capabilityAuraPosition(350, 175, bounds)).toEqual({ x: 250, y: 125 });
    expect(capabilityAuraPosition(20, 900, bounds)).toEqual({ x: 0, y: 300 });
    expect(capabilityBorderGlowOpacity(104, 150, bounds, 48)).toBeCloseTo(0.92, 2);
    expect(capabilityBorderGlowOpacity(250, 150, bounds, 48)).toBe(0);
  });

  it("derives a bounded, calm card-stack target as the following card approaches", () => {
    expect(
      capabilityStackTarget({
        itemDistance: 160,
        nextCardTop: 480,
        stackTop: 100
      })
    ).toEqual({ brightness: 1, lift: 0, scale: 1 });
    expect(
      capabilityStackTarget({
        itemDistance: 160,
        nextCardTop: 180,
        stackTop: 100
      })
    ).toEqual({ brightness: 0.96, lift: -3, scale: 0.9825 });
    expect(
      capabilityStackTarget({
        itemDistance: 160,
        nextCardTop: 80,
        stackTop: 100
      })
    ).toEqual({ brightness: 0.92, lift: -6, scale: 0.965 });
  });

  it("keeps FAQ IDs stable and toggles one controlled question at a time", () => {
    expect(faqControlIds("faq / one", "answer-a", 1)).toEqual({
      buttonId: "faq-one-faq-button-answer-a-1",
      regionId: "faq-one-faq-region-answer-a-1"
    });
    expect(faqControlIds("19625dad-8c4b", "530a9463-2a44", 0)).toEqual({
      buttonId: "item-19625dad-8c4b-faq-button-item-530a9463-2a44-0",
      regionId: "item-19625dad-8c4b-faq-region-item-530a9463-2a44-0"
    });
    expect(nextAccordionState(0, 0)).toBeNull();
    expect(nextAccordionState(0, 1)).toBe(1);
    expect(nextAccordionState(null, 2)).toBe(2);
  });

  it("renders controls only for complete FAQ records and keeps partial records ordinary", () => {
    const markup = renderToStaticMarkup(
      <FaqAccordion
        {...motionProps}
        items={[
          { answer: "Answer one", id: "one", question: "Question one" },
          { answer: "", id: "question-only", question: "Question only" },
          { answer: "Answer without question", id: "answer-only", question: "" }
        ]}
        widgetId="faq-one"
      />
    );

    expect(markup.match(/aria-expanded="true"/g)).toHaveLength(1);
    expect(markup.match(/aria-controls=/g)).toHaveLength(1);
    expect(markup.match(/<h3><button/g)).toHaveLength(1);
    expect(markup.match(/role="region"/g)).toHaveLength(1);
    expect(markup).toContain("Answer one");
    expect(markup).toContain("<h3>Question only</h3>");
    expect(markup).toContain("Answer without question");
    expect(markup).not.toContain("faq-button-question-only");
    expect(markup).not.toContain("faq-region-question-only");
    expect(markup).not.toContain("faq-region-answer-only");
    expect(markup).not.toContain('hidden=""');
  });

  it("renders ordered FAQ columns while keeping every server-rendered answer available", () => {
    const markup = renderToStaticMarkup(
      <FaqAccordion
        {...motionProps}
        items={[
          { answer: "Answer one", column: 0, id: "one", question: "Question one" },
          { answer: "Answer two", column: 1, id: "two", question: "Question two" }
        ]}
        layout="twoColumns"
        widgetId="home-faq"
      />
    );

    expect(markup).toContain("home-faq__list--two-columns");
    expect(markup.match(/class="home-faq__column"/g)).toHaveLength(2);
    expect(markup).toContain('data-faq-answer-state="expanded"');
    expect(markup).toContain("Answer one");
    expect(markup).toContain("Answer two");
    expect(markup).not.toContain('hidden=""');
    expect(markup).not.toContain('inert=""');
  });
});
