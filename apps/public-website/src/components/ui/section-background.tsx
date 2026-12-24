import type { CSSProperties, ReactNode } from "react";
import {
  sectionFillCss,
  splitGlowDecoration,
  type SectionBackground,
  type SectionDecoration
} from "@taskedin/shared-types-validation/section-background";
import { ScrollMask } from "./scroll-mask";
import { AnimatedSectionLayer, FloatingShapeLayer } from "./section-layer.client";

// A missing override keeps the original fill, artwork, or both. On blocks
// with native glows the gradients are composed above the replacement fill.
export function sectionSurface(surface?: SectionBackground) {
  if (!surface) return {};
  const { fill, decorations } = surface;
  return {
    "data-section-fill": fill?.type,
    "data-section-decorations": decorations && (decorations.length ? "custom" : "none"),
    style: {
      ...(fill && { background: `var(--section-native-art, none), ${sectionFillCss(fill)}` }),
      ...(decorations && { "--section-native-art": "none" })
    } as CSSProperties
  };
}

function layerStyle(
  { color, opacity, scale, kind }: SectionDecoration,
  order?: number
): CSSProperties {
  return {
    "--layer-color":
      kind === "splitGlow" && color === splitGlowDecoration().color
        ? "var(--section-art-primary)"
        : color,
    "--layer-size": scale / 100,
    opacity: opacity / 100,
    zIndex: order
  } as CSSProperties;
}

export function SectionLayer({
  layer,
  order
}: Readonly<{ layer: SectionDecoration; order?: number }>) {
  if (layer.kind === "scrollMask") return null;
  return (
    <div className="section-art__layer" data-layer={layer.kind} style={layerStyle(layer, order)}>
      {layer.kind === "floatingShapes" ? (
        layer.opacity > 0 && <FloatingShapeLayer color={layer.color} animated={layer.animated} />
      ) : (
        <span className="section-art__pattern" />
      )}
      {layer.kind !== "floatingShapes" &&
      (layer.animated || layer.kind === "sineGrid") &&
      layer.opacity > 0 ? (
        <AnimatedSectionLayer
          animated={layer.animated}
          kind={layer.kind}
          scale={layer.scale}
          color={layer.color}
          key={
            layer.kind === "sineGrid" ? layer.kind : `${layer.kind}-${layer.color}-${layer.scale}`
          }
        />
      ) : null}
    </div>
  );
}

export function SectionLayers({ surface }: Readonly<{ surface?: SectionBackground }>) {
  if (!surface?.decorations?.length) return null;
  return (
    <div aria-hidden="true" className="section-art">
      {surface.decorations.map((layer) => (
        <SectionLayer key={layer.kind} layer={layer} />
      ))}
    </div>
  );
}

// Legacy sections and sandbox frames do not use SectionShell. Only opt-in
// instances get a containing surface. Never inject styles into the sandbox.
export function BackgroundBoundary({
  children,
  surface
}: Readonly<{ children: ReactNode; surface?: SectionBackground }>) {
  if (!surface) return children;
  return (
    <div className="section-surface" {...sectionSurface(surface)}>
      <SectionLayers surface={surface} />
      <ScrollMask layers={surface.decorations} />
      {children}
    </div>
  );
}
