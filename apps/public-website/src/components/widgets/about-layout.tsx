import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import type { ReactNode } from "react";

import { MotionBoundary } from "../interaction/motion-boundary";
import { SectionHeading } from "../ui/section-heading";
import { SectionShell } from "../ui/section-shell";
import { contentText } from "./home-widget-helpers";
import type { AboutCapablePublicWidgetPresentation, PublicWidgetViewModel } from "./widget-types";

export function aboutPresentation(
  widget: PublicWidgetViewModel
): AboutCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "about") {
    throw new Error(`About renderer received non-About widget ${widget.key}`);
  }
  return widget.presentation.value;
}

export function AboutWidgetFrame({
  children,
  className,
  headingId,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = aboutPresentation(widget);
  const aboutHero = presentation.preset === "aboutHero";
  // The timeline and full-width banner own their artwork. Explicit editor
  // decorations, including an empty list, still replace the native artwork.
  const surface =
    presentation.preset === "aboutOriginTimeline" || presentation.preset === "aboutCta"
      ? widget.sectionBackground
      : {
          decorations: blockBackgroundDefault(
            `about.${presentation.widgetKey}.${presentation.preset}`,
            presentation.background
          ).decorations,
          ...widget.sectionBackground
        };
  const content = (
    <div
      className={`about-widget ${className}`}
      data-media-position={presentation.mediaPosition}
      data-motion-sequence={aboutHero ? "hero" : "staggered"}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
      id={presentation.preset === "aboutOriginTimeline" ? "origin" : undefined}
    >
      {children}
    </div>
  );

  return (
    <SectionShell
      surface={surface}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`about-section about-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={contentText(widget, "title", "heading") ? headingId : undefined}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width="content"
    >
      <div className="section-shell__container">
        {presentation.motion === "none" || presentation.preset === "aboutOriginTimeline" ? (
          content
        ) : (
          <MotionBoundary
            id={widget.id}
            immediateEntrance={aboutHero}
            intensity={presentation.intensity}
            paintHero={aboutHero}
            replayOnScroll={!aboutHero}
            sectionMotion={presentation.motion}
            stagedEntrance={aboutHero}
          >
            {content}
          </MotionBoundary>
        )}
      </div>
    </SectionShell>
  );
}

export function AboutHeading({
  level = 2,
  widget
}: Readonly<{ level?: 1 | 2 | 3 | 4 | 5 | 6; widget: PublicWidgetViewModel }>) {
  const presentation = aboutPresentation(widget);
  const title = contentText(widget, "title", "heading");
  if (!title) return null;
  return (
    <SectionHeading
      accentText={contentText(widget, "accentText")}
      description={contentText(widget, "description", "subtitle", "summary")}
      eyebrow={contentText(widget, "eyebrow", "kicker")}
      id={`${widget.id}-heading`}
      intensity={presentation.intensity}
      level={level}
      sectionMotion={presentation.motion}
      title={title}
    />
  );
}
