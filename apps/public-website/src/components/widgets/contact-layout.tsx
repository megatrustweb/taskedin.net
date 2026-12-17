import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import type { ReactNode } from "react";
import { MotionBoundary } from "../interaction/motion-boundary";
import { SectionHeading } from "../ui/section-heading";
import { SectionShell } from "../ui/section-shell";
import { contentText } from "./home-widget-helpers";
import type { ContactCapablePublicWidgetPresentation, PublicWidgetViewModel } from "./widget-types";

function contactPresentation(
  widget: PublicWidgetViewModel
): ContactCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "contact") {
    throw new Error(`Contact renderer received non-Contact widget ${widget.key}`);
  }
  return widget.presentation.value;
}

export function ContactWidgetFrame({
  children,
  className,
  headingId,
  id,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  id?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = contactPresentation(widget);
  const content = (
    <div
      className={`contact-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
      id={id}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={{
        decorations: blockBackgroundDefault(
          `contact.${presentation.widgetKey}.${presentation.preset}`,
          presentation.background
        ).decorations,
        ...widget.sectionBackground
      }}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`contact-section contact-section--${presentation.widgetKey}--${presentation.preset}`}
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
            immediateEntrance={presentation.preset === "contactHero"}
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

export function ContactHeading({
  level = 2,
  widget
}: Readonly<{ level?: 1 | 2; widget: PublicWidgetViewModel }>) {
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = contactPresentation(widget);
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
