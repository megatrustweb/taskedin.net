"use client";

import { useRef, type CSSProperties } from "react";
import type { SectionDecoration } from "@taskedin/shared-types-validation/section-background";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { useHeroMotionScope } from "./hero-motion-scope.client";
import { HeroSineGrid, heroSineGridState } from "./hero-sine-grid.client";
import { useHeroDissonance } from "./use-hero-dissonance.client";
import { useMotionEnvironment } from "./use-motion-environment.client";

import { heroDecorations, type HeroDecoration } from "./hero-shapes";
export { heroDecorations, type HeroDecoration } from "./hero-shapes";

function rounded(value: number, precision = 3) {
  const factor = 10 ** precision;
  const result = (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor;
  return Object.is(result, -0) ? 0 : result;
}

type ShapeSettings = Pick<SectionDecoration, "color" | "opacity" | "animated">;

function shapeTint(color: string, settings?: ShapeSettings) {
  if (!settings) return color;
  if (settings.color.toLowerCase() !== "#6ebbb9")
    return `color-mix(in srgb, ${settings.color} ${settings.opacity}%, transparent)`;
  // Keep the original 16 individual tints and relative alpha around the
  // authored 24% midpoint. Full opacity is still reachable for each shape.
  if (settings.opacity === 24) return color;
  return color.replace(/(\d+)%\)$/, (_, alpha: string) => {
    const original = Number(alpha);
    const next =
      settings.opacity < 24
        ? (original * settings.opacity) / 24
        : original + ((100 - original) * (settings.opacity - 24)) / 76;
    return `${rounded(next)}%)`;
  });
}

export function heroDecorationStyle(
  decoration: HeroDecoration,
  amplitudeScale: number,
  settings?: ShapeSettings
): CSSProperties {
  const scale = Number.isFinite(amplitudeScale) ? Math.min(1, Math.max(0, amplitudeScale)) : 0;
  const safeInlineInset =
    16 + Math.max(Math.abs(decoration.floatFromXPx), Math.abs(decoration.floatToXPx)) * scale;
  const safeBlockInset =
    24 + Math.max(Math.abs(decoration.floatFromPx), Math.abs(decoration.floatToPx)) * scale;
  const style: Record<string, string> = {
    "--hero-shape-color": shapeTint(decoration.color, settings),
    "--hero-shape-delay": `${decoration.delayMs}ms`,
    "--hero-shape-duration": `${decoration.durationMs}ms`,
    "--hero-shape-inline-safe": `${rounded(safeInlineInset)}px`,
    "--hero-shape-radius": `${decoration.borderRadiusPx}px`,
    "--hero-shape-size": `${decoration.sizePx}px`,
    "--hero-shape-size-fluid": `${rounded((decoration.sizePx / 1440) * 100, 4)}vw`,
    "--hero-shape-x": `${rounded((decoration.xPx / 1440) * 100, 4)}%`,
    "--hero-shape-x-from": `${rounded(decoration.floatFromXPx * scale)}px`,
    "--hero-shape-x-to": `${rounded(decoration.floatToXPx * scale)}px`,
    "--hero-shape-y": `${rounded((decoration.yPx / 885) * 100, 4)}%`,
    "--hero-shape-block-safe": `${rounded(safeBlockInset)}px`,
    "--hero-shape-y-from": `${rounded(decoration.floatFromPx * scale)}px`,
    "--hero-shape-y-to": `${rounded(decoration.floatToPx * scale)}px`,
    "--hero-shape-r-from": `${rounded(decoration.rotateFromDeg * scale)}deg`,
    "--hero-shape-r-to": `${rounded(decoration.rotateToDeg * scale)}deg`
  };
  return style as CSSProperties;
}

export function HeroDecorations({
  grid,
  intensity,
  sectionMotion,
  shapes
}: Readonly<{
  grid?: { scale: number; color?: string; animated: boolean } | null;
  intensity: number;
  sectionMotion: MotionSectionPreset;
  shapes?: ShapeSettings | null;
}>) {
  const decorationsRef = useRef<HTMLDivElement>(null);
  const { inViewport, userStopped } = useHeroMotionScope();
  const { policy, ready } = useMotionEnvironment({
    inViewport,
    intensity,
    sectionMotion,
    userStopped
  });
  const amplitudeScale = policy.maxTranslationPx / 70;
  const gridState = heroSineGridState(inViewport, policy.continuousState);
  // A static frame keeps the same wave geometry in compact and reduced-motion modes.
  const needsStillFrame = ready && inViewport && grid && gridState === "disabled";
  const still = needsStillFrame || (grid?.animated === false && gridState === "running");
  const shapeState =
    shapes === null || shapes?.animated === false ? "disabled" : policy.continuousState;
  useHeroDissonance({
    amplitudeScale,
    enabled: shapeState === "running" && policy.pointer === "fine",
    rootRef: decorationsRef,
    shapes: heroDecorations
  });

  return (
    <div
      aria-hidden="true"
      className="home-hero__decorations"
      data-hero-decoration-state={shapeState}
      data-hero-dissonance="disabled"
      ref={decorationsRef}
    >
      {grid !== null && (
        <HeroSineGrid
          color={grid?.color}
          scale={grid?.scale}
          state={still ? "paused" : gridState}
        />
      )}
      {shapes !== null &&
        heroDecorations.map((decoration) => (
          <span
            className="home-hero__shape"
            data-hero-decoration-id={decoration.id}
            data-hero-shape-kind={decoration.kind}
            key={decoration.id}
            style={heroDecorationStyle(decoration, amplitudeScale, shapes)}
          >
            <span className="home-hero__shape-body" />
          </span>
        ))}
    </div>
  );
}
