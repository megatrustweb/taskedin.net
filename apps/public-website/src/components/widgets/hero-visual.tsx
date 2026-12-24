import type { PublicMedia } from "@taskedin/shared-types-validation";
import type { CSSProperties } from "react";
import {
  deviceHeroLayers,
  heroGridStroke,
  type SectionDecoration
} from "@taskedin/shared-types-validation/section-background";

import { PublicImagePreload } from "../ui/public-image-preload";
import { selectPublicMedia } from "../../lib/public-media";
import { responsivePublicRaster } from "../../lib/responsive-public-raster";
import type { SupportedLanguage } from "../../lib/types";
import type { MotionSectionPreset } from "../../lib/motion-policy";
import { HeroDecorationsIsland } from "../interaction/home-interaction-islands.client";
import { EmptyMedia } from "../ui/empty-media";
import { SectionLayer } from "../ui/section-background";
import { ResilientCmsMedia } from "../ui/resilient-cms-media.client";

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
  lead: boolean;
  mediaById: ReadonlyMap<string, PublicMedia>;
  mobileMediaId: string;
};

export function HeroDeviceStage({
  alt,
  desktopMediaId,
  language,
  lead,
  mediaById,
  mobileMediaId
}: Readonly<HeroDeviceStageProps>) {
  function device(mediaId: string, sizes: string) {
    const selected = selectPublicMedia(mediaById, {
      mediaId,
      language,
      usage: "decorative",
      required: false,
      fallbackSize: { width: 1600, height: 900 }
    });
    return selected?.status === "ready" ? responsivePublicRaster(selected, sizes) : null;
  }

  // Match the capped stage and device widths in home-figma.css. React does
  // not auto-preload images inside picture, so hint just the leading device.
  const desktopSize = "min(89.489vw, 945px)";
  const desktop = device(desktopMediaId, desktopSize);
  const mobileSize = desktop ? "min(41.667vw, 440px)" : "min(58vw, 520px)";
  const mobile = device(mobileMediaId, mobileSize);
  const primary = desktop ?? mobile;
  const singleDeviceClass = desktop && mobile ? "" : " home-hero__device--primary";

  return (
    <div
      {...(alt ? { "aria-label": alt, role: "img" as const } : { "aria-hidden": true })}
      className="home-hero__device-stage"
    >
      {lead && primary && (
        <PublicImagePreload media={primary} sizes={desktop ? desktopSize : mobileSize} />
      )}
      {desktop ? (
        <div className={`home-hero__device home-hero__device--browser${singleDeviceClass}`}>
          <ResilientCmsMedia media={desktop} sizes={desktopSize} preserveDecorativeSpace priority />
        </div>
      ) : null}
      {mobile ? (
        <div className={`home-hero__device home-hero__device--mobile${singleDeviceClass}`}>
          <ResilientCmsMedia media={mobile} sizes={mobileSize} preserveDecorativeSpace priority />
        </div>
      ) : null}
      {!desktop && !mobile ? (
        <div className="home-hero__device home-hero__device--fallback">
          <EmptyMedia aspectRatio="1600 / 900" decorative label="" />
        </div>
      ) : null}
      <span aria-hidden="true" className="home-hero__device-fade" />
    </div>
  );
}
