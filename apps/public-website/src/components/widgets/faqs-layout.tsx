import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import type { ReactNode } from "react";
import { MotionBoundary } from "../interaction/motion-boundary";
import { SectionHeading } from "../ui/section-heading";
import { SectionShell } from "../ui/section-shell";
import { contentText } from "./home-widget-helpers";
import type { FaqsCapablePublicWidgetPresentation, PublicWidgetViewModel } from "./widget-types";

function faqsPresentation(widget: PublicWidgetViewModel): FaqsCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "faqs") {
    throw new Error(`FAQs renderer received non-FAQs widget ${widget.key}`);
  }
  return widget.presentation.value;
}

export function FaqsWidgetFrame({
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
  const presentation = faqsPresentation(widget);
  const surface = {
    decorations: blockBackgroundDefault(
      `faq.${presentation.widgetKey}.${presentation.preset}`,
      presentation.background
    ).decorations,
    ...widget.sectionBackground
  };
  const content = (
    <div
      className={`faqs-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={surface}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`faqs-section faqs-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={contentText(widget, "title") ? headingId : undefined}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width="content"
    >
      <div className="section-shell__container">
        {presentation.motion === "none" ? (
          content
        ) : (
          <MotionBoundary
            id={widget.id}
            immediateEntrance={presentation.preset === "faqsHero"}
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
          >
            {content}
          </MotionBoundary>
        )}
      </div>
    </SectionShell>
  );
}

export function FaqsHeading({
  level = 2,
  widget
}: Readonly<{ level?: 1 | 2; widget: PublicWidgetViewModel }>) {
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = faqsPresentation(widget);
  return (
    <SectionHeading
      description={contentText(widget, "description")}
      eyebrow={contentText(widget, "eyebrow")}
      id={`${widget.id}-heading`}
      intensity={presentation.intensity}
      level={level}
      sectionMotion={presentation.motion}
      title={title}
    />
  );
}
