import type { PublicMedia } from "@taskedin/shared-types-validation";
import type { CSSProperties } from "react";
import {
  deviceHeroLayers,
  heroGridStroke,
  type SectionDecoration
} from "@taskedin/shared-types-validation/section-background";

import type { SupportedLanguage } from "../../lib/types";
import type { MotionSectionPreset } from "../../lib/motion-policy";
import { HeroDecorationsIsland } from "../interaction/home-interaction-islands.client";
import { EmptyMedia } from "../ui/empty-media";
import { SectionLayer } from "../ui/section-background";
import { hasRenderableWidgetMedia, WidgetMedia } from "./home-widget-helpers";

// Native artwork and generic layers share the same stacking context. Editing
// one must not change the renderer, palette or playback policy of another.
export function nativeHeroLayers(saved?: SectionDecoration[]) {
  const layers = deviceHeroLayers(saved);
  return layers.some(({ kind }) => kind === "sineGrid" || kind === "floatingShapes")
    ? layers
    : undefined;
}

export type HeroBackdropProps = {
  intensity: number;
  layers: SectionDecoration[];
  sectionMotion: MotionSectionPreset;
};

export function HeroBackdrop({ intensity, layers, sectionMotion }: Readonly<HeroBackdropProps>) {
  const gridIndex = layers.findIndex(({ kind }) => kind === "sineGrid");
  const shapesIndex = layers.findIndex(({ kind }) => kind === "floatingShapes");
  const grid = layers[gridIndex];
  const shapes = layers[shapesIndex];
  const style = {
    "--hero-grid-order": gridIndex,
    "--hero-grid-opacity": (grid?.opacity ?? 0) / 100,
    "--hero-shapes-order": shapesIndex,
    "--hero-shapes-scale": (shapes?.scale ?? 100) / 100
  } as CSSProperties;
  return (
    <div aria-hidden="true" className="home-hero__backdrop" style={style}>
      {grid?.opacity ? (
        <span
          className="home-hero__grid-still"
          style={
            {
              "--grid-scale": grid.scale / 100,
              "--grid-stroke":
                grid.color.toLowerCase() === heroGridStroke
                  ? "var(--home-sine-grid-stroke, " + heroGridStroke + ")"
                  : grid.color
            } as CSSProperties
          }
        />
      ) : null}
      <div className="section-art">
        {layers.map((layer, index) =>
          index === gridIndex || index === shapesIndex ? null : (
            <SectionLayer key={layer.kind} layer={layer} order={index} />
          )
        )}
      </div>
      <HeroDecorationsIsland
        intensity={intensity}
        sectionMotion={sectionMotion}
        grid={
          grid?.opacity
            ? {
                animated: grid.animated,
                scale: grid.scale / 100,
                color: grid.color.toLowerCase() === heroGridStroke ? undefined : grid.color
              }
            : null
        }
        shapes={shapes?.opacity ? shapes : null}
      />
    </div>
  );
}

export type HeroDeviceStageProps = {
  alt: string;
  desktopMediaId: string;
  language: SupportedLanguage;
  mediaById: ReadonlyMap<string, PublicMedia>;
  mobileMediaId: string;
};

export function HeroDeviceStage({
  alt,
  desktopMediaId,
  language,
  mediaById,
  mobileMediaId
}: Readonly<HeroDeviceStageProps>) {
  const hasDesktopMedia = hasRenderableWidgetMedia({
    fallbackAlt: alt,
    language,
    mediaById,
    mediaId: desktopMediaId
  });
  const hasMobileMedia = hasRenderableWidgetMedia({
    fallbackAlt: alt,
    language,
    mediaById,
    mediaId: mobileMediaId
  });
  const mobileIsPrimary = hasMobileMedia && !hasDesktopMedia;

  return (
    <div
      {...(alt ? { "aria-label": alt, role: "img" as const } : { "aria-hidden": true })}
      className="home-hero__device-stage"
    >
      {hasDesktopMedia ? (
        <WidgetMedia
          decorative
          language={language}
          mediaById={mediaById}
          mediaId={desktopMediaId}
          preserveDecorativeSpace
          priority
          resilient
          sizes="(max-width: 1199px) 90vw, 945px"
          wrapperClassName="home-hero__device home-hero__device--browser"
        />
      ) : null}
      {hasMobileMedia ? (
        <WidgetMedia
          decorative
          language={language}
          mediaById={mediaById}
          mediaId={mobileMediaId}
          preserveDecorativeSpace
          priority
          resilient
          sizes={
            mobileIsPrimary ? "(max-width: 1199px) 58vw, 520px" : "(max-width: 1199px) 42vw, 440px"
          }
          wrapperClassName={`home-hero__device home-hero__device--mobile${mobileIsPrimary ? " home-hero__device--primary" : ""}`}
        />
      ) : null}
      {!hasDesktopMedia && !hasMobileMedia ? (
        <div className="home-hero__device home-hero__device--fallback">
          <EmptyMedia aspectRatio="1600 / 900" decorative label="" />
        </div>
      ) : null}
      <span aria-hidden="true" className="home-hero__device-fade" />
    </div>
  );
}
