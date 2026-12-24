import {
  scrollMaskDecoration,
  type SectionDecoration
} from "@taskedin/shared-types-validation/section-background";
import type { CSSProperties, ReactNode } from "react";

// This layer covers the section paint as well as the content. Keep it outside
// the negative stacking context of the other, purely decorative layers.
export function ScrollMask({
  layers,
  mark,
  native = false
}: Readonly<{ layers?: SectionDecoration[]; mark?: ReactNode; native?: boolean }>) {
  const mask = native
    ? scrollMaskDecoration()
    : layers?.find((layer) => layer.kind === "scrollMask");
  if (!mask?.opacity) return null;
  return (
    <>
      <span
        data-reverse={mask.reverse || undefined}
        className="section-scroll-mask"
        data-layer="scrollMask"
        data-animated={mask.animated}
        aria-hidden="true"
        style={
          {
            "--mask-tint": mask.color,
            "--mask-alpha": mask.opacity / 100,
            "--mask-scale": mask.scale / 100
          } as CSSProperties
        }
      >
        {mark && mask.animated ? (
          <span className="section-scroll-mask__sky">
            <i />
            <i />
            <i />
          </span>
        ) : null}
      </span>
      {mark && mask.animated ? (
        <span
          aria-hidden="true"
          className="section-scroll-mask__mark"
          data-reverse={mask.reverse || undefined}
        >
          {mark}
        </span>
      ) : null}
    </>
  );
}
