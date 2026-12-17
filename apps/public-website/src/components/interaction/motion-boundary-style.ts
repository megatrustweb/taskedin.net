import type { CSSProperties } from "react";

import { HOME_MOTION_TIMINGS, type ResolvedMotionPolicy } from "../../lib/motion-policy";

type MotionBoundaryStylePolicy = Pick<ResolvedMotionPolicy, "durationScale" | "maxTranslationPx">;

function scaled(value: number, scale: number) {
  return Math.round(value * scale * 1000) / 1000;
}

function heroMotionStyle(policy: MotionBoundaryStylePolicy) {
  const translationScale = policy.maxTranslationPx / 70;
  const hero = HOME_MOTION_TIMINGS.heroReveal;
  return {
    "--hero-badge-duration": `${scaled(hero.badge.completeByMs, policy.durationScale)}ms`,
    "--hero-badge-y": `${scaled(hero.badge.translateYPx, translationScale)}px`,
    "--hero-cta-delay": `${scaled(hero.cta.delayMs, policy.durationScale)}ms`,
    "--hero-cta-duration": `${scaled(
      hero.cta.completeByMs - hero.cta.delayMs,
      policy.durationScale
    )}ms`,
    "--hero-cta-y": `${scaled(hero.cta.translateYPx, translationScale)}px`,
    "--hero-headline-delay": `${scaled(hero.headline.delayMs, policy.durationScale)}ms`,
    "--hero-headline-duration": `${scaled(
      hero.headline.completeByMs - hero.headline.delayMs,
      policy.durationScale
    )}ms`,
    "--hero-headline-y": `${scaled(hero.headline.translateYPx, translationScale)}px`,
    "--hero-media-delay": `${scaled(hero.media.delayMs, policy.durationScale)}ms`,
    "--hero-media-duration": `${scaled(
      hero.media.completeByMs - hero.media.delayMs,
      policy.durationScale
    )}ms`,
    "--hero-media-y": `${scaled(hero.media.translateYPx, translationScale)}px`,
    "--hero-mobile-delay": `${scaled(hero.mobile.delayMs, policy.durationScale)}ms`,
    "--hero-mobile-duration": `${scaled(
      hero.mobile.completeByMs - hero.mobile.delayMs,
      policy.durationScale
    )}ms`,
    "--hero-mobile-y": `${scaled(hero.mobile.translateYPx, translationScale)}px`,
    "--hero-subtitle-delay": `${scaled(hero.subtitle.delayMs, policy.durationScale)}ms`,
    "--hero-subtitle-duration": `${scaled(
      hero.subtitle.completeByMs - hero.subtitle.delayMs,
      policy.durationScale
    )}ms`,
    "--hero-subtitle-y": `${scaled(hero.subtitle.translateYPx, translationScale)}px`,
    "--hero-text-blur-y": `${scaled(-14, translationScale)}px`
  };
}

// First paint precedes the viewport store. Reuse the same timing tokens and
// let the media queries select the viewport and profile factors until mount.
export function initialHeroMotionStyle(intensity: number): CSSProperties {
  const amount = Math.min(100, Math.max(0, intensity)) / 100;
  const tokens = heroMotionStyle({
    durationScale: 1,
    maxTranslationPx: HOME_MOTION_TIMINGS.heroReveal.media.translateYPx * amount
  });
  return Object.fromEntries(
    Object.entries(tokens).map(([key, value]) => [
      key,
      key.endsWith("-y")
        ? `calc(${value} / var(--hero-distance-divisor, 1) / var(--hero-profile-divisor, 1))`
        : `calc(${value} / var(--hero-time-divisor, 1))`
    ])
  );
}

export function motionBoundaryStyle(policy: MotionBoundaryStylePolicy, hasHero = true) {
  const translationScale = policy.maxTranslationPx / 70;
  return {
    ...(hasHero ? heroMotionStyle(policy) : {}),
    "--motion-boundary-translation": `${scaled(24, translationScale)}px`,
    "--motion-boundary-translation-negative": `${scaled(-24, translationScale)}px`,
    "--motion-heading-translation-negative": `${scaled(-14, translationScale)}px`,
    "--motion-section-duration": `${scaled(650, policy.durationScale)}ms`
  } as CSSProperties;
}

export function applyMotionBoundaryStyle(
  declaration: Pick<CSSStyleDeclaration, "cssText">,
  policy: MotionBoundaryStylePolicy,
  hasHero = true
) {
  declaration.cssText = Object.entries(motionBoundaryStyle(policy, hasHero))
    .map(([property, value]) => `${property}:${String(value)}`)
    .join(";");
}
