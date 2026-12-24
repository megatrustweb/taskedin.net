import type { PublicWidgetPresentation } from "@taskedin/shared-types-validation";
import { publicBackgroundPresets } from "@taskedin/shared-types-validation/public-theme-values";
import {
  publicPresentationAlignments,
  publicPresentationDensities,
  publicPresentationHeadingScales,
  publicPresentationLayouts,
  publicPresentationMediaPositions
} from "@taskedin/shared-types-validation/public-widget-presentation-values";
import type { ReactNode } from "react";
import type { SectionBackground } from "@taskedin/shared-types-validation/section-background";
import { ScrollMask } from "./scroll-mask";
import { SectionLayers, sectionSurface } from "./section-background";

export const publicSectionWidths = ["full", "content", "narrow"] as const;

export type PublicSectionBackground = (typeof publicBackgroundPresets)[number];
export type PublicSectionAlignment = (typeof publicPresentationAlignments)[number];
export type PublicSectionDensity = (typeof publicPresentationDensities)[number];
export type PublicSectionHeadingScale = (typeof publicPresentationHeadingScales)[number];
export type PublicSectionPresentation = (typeof publicPresentationLayouts)[number];
export type PublicSectionMediaPosition = (typeof publicPresentationMediaPositions)[number];
export type PublicSectionWidth = (typeof publicSectionWidths)[number];
export type PublicSectionWindowBehavior = PublicWidgetPresentation["windowBehavior"];

function allowlisted<Value extends string>(
  value: Value | undefined,
  allowed: readonly Value[],
  fallback: Value
) {
  return value && allowed.includes(value) ? value : fallback;
}

export function SectionShell({
  alignment,
  artwork,
  background,
  children,
  className,
  contained = true,
  density,
  headingScale,
  labelledBy,
  mediaPosition,
  maskMark,
  presentation,
  surface,
  windowBehavior,
  width
}: Readonly<{
  alignment?: PublicSectionAlignment;
  artwork?: ReactNode;
  maskMark?: ReactNode;
  background?: PublicSectionBackground;
  children: ReactNode;
  className?: string;
  contained?: boolean;
  density?: PublicSectionDensity;
  headingScale?: PublicSectionHeadingScale;
  labelledBy?: string;
  mediaPosition?: PublicSectionMediaPosition;
  presentation?: PublicSectionPresentation;
  surface?: SectionBackground;
  windowBehavior?: PublicSectionWindowBehavior;
  width?: PublicSectionWidth;
}>) {
  const safeAlignment = allowlisted(alignment, publicPresentationAlignments, "start");
  const safeBackground = allowlisted(background, publicBackgroundPresets, "none");
  const safeDensity = allowlisted(density, publicPresentationDensities, "comfortable");
  const safeHeadingScale = allowlisted(headingScale, publicPresentationHeadingScales, "default");
  const safePresentation = allowlisted(presentation, publicPresentationLayouts, "default");
  const safeMediaPosition = allowlisted(mediaPosition, publicPresentationMediaPositions, "none");
  const safeWidth = allowlisted(width, publicSectionWidths, "content");
  const effective = (windowClass: keyof PublicSectionWindowBehavior) => {
    const override = windowBehavior?.[windowClass];
    return {
      alignment: allowlisted(override?.alignment, publicPresentationAlignments, safeAlignment),
      density: allowlisted(override?.density, publicPresentationDensities, safeDensity),
      layout: allowlisted(override?.layout, publicPresentationLayouts, safePresentation),
      mediaPosition: allowlisted(
        override?.mediaPosition,
        publicPresentationMediaPositions,
        safeMediaPosition
      )
    };
  };
  const compact = effective("compact");
  const medium = effective("medium");
  const expanded = effective("expanded");
  const large = effective("large");
  const extraLarge = effective("extraLarge");

  return (
    <section
      aria-labelledby={labelledBy}
      className={`section-shell${className ? ` ${className}` : ""}`}
      data-alignment={safeAlignment}
      data-background={safeBackground}
      data-density={safeDensity}
      data-heading-scale={safeHeadingScale}
      data-presentation={safePresentation}
      data-layout-compact={compact.layout}
      data-alignment-compact={compact.alignment}
      data-media-position-compact={compact.mediaPosition}
      data-density-compact={compact.density}
      data-layout-medium={medium.layout}
      data-alignment-medium={medium.alignment}
      data-media-position-medium={medium.mediaPosition}
      data-density-medium={medium.density}
      data-layout-expanded={expanded.layout}
      data-alignment-expanded={expanded.alignment}
      data-media-position-expanded={expanded.mediaPosition}
      data-density-expanded={expanded.density}
      data-layout-large={large.layout}
      data-alignment-large={large.alignment}
      data-media-position-large={large.mediaPosition}
      data-density-large={large.density}
      data-layout-extra-large={extraLarge.layout}
      data-alignment-extra-large={extraLarge.alignment}
      data-media-position-extra-large={extraLarge.mediaPosition}
      data-density-extra-large={extraLarge.density}
      data-width={safeWidth}
      {...sectionSurface(surface)}
    >
      {artwork ?? (surface?.decorations?.length ? <SectionLayers surface={surface} /> : null)}
      {surface?.decorations && <ScrollMask layers={surface.decorations} mark={maskMark} />}
      {contained ? <div className="section-shell__container">{children}</div> : children}
    </section>
  );
}
