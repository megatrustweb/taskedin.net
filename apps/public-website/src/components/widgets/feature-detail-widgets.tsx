import type { ReactNode } from "react";
import { featureDetailLayoutSchema } from "@taskedin/shared-types-validation";
import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";

import { languageDirection } from "../../lib/i18n";
import { MotionBoundary } from "../interaction/motion-boundary";
import { SectionShell } from "../ui/section-shell";
import {
  FeatureDetailBenefits,
  FeatureDetailProblem,
  FeatureDetailProcess
} from "./feature-detail-cards";
import { parseFeatureDetailContent, parseFeatureDetailSettings } from "./feature-detail-content";
import { FeatureDetailCta } from "./feature-detail-cta";
import { FeatureDetailHero } from "./feature-detail-hero";
import { FeatureDetailMedia } from "./feature-detail-media";
import { FeatureDetailRelated, resolveRelatedFeatures } from "./feature-detail-related";
import type {
  FeatureDetailCapablePublicWidgetPresentation,
  WidgetBlockProps
} from "./widget-types";

function FeatureDetailWidgetFrame({
  children,
  className,
  presentation,
  ...props
}: Readonly<
  WidgetBlockProps & {
    children: ReactNode;
    className: string;
    presentation: FeatureDetailCapablePublicWidgetPresentation;
  }
>) {
  const { language, widget } = props;
  const layout = featureDetailLayoutSchema.safeParse(widget.config.featureDetailLayout).data;
  const content = (
    <div
      className={`feature-detail-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
      dir={languageDirection(language)}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={
        presentation.preset === "featureDetailCta"
          ? widget.sectionBackground
          : {
              decorations: blockBackgroundDefault(
                `feature_detail.${presentation.widgetKey}.${presentation.preset}`,
                presentation.background,
                layout
              ).decorations,
              ...widget.sectionBackground
            }
      }
      alignment={presentation.alignment}
      background={presentation.background}
      className={`feature-detail-section feature-detail-section--${presentation.preset}${layout ? ` feature-detail-section--${layout}` : ""}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={`${widget.id}-heading`}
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
            immediateEntrance={presentation.preset === "featureDetailHero"}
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

export function FeatureDetailWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: FeatureDetailCapablePublicWidgetPresentation }>) {
  const { widget } = props;
  const headingId = `${widget.id}-heading`;

  switch (presentation.preset) {
    case "featureDetailHero": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      const settings = parseFeatureDetailSettings(widget, presentation.preset);
      if (!content || !settings) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-hero"
          presentation={presentation}
        >
          <FeatureDetailHero {...props} content={content} settings={settings} />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailProblem": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      if (!content) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-problem"
          presentation={presentation}
        >
          <FeatureDetailProblem content={content} headingId={headingId} />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailProcess": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      if (!content) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-process"
          presentation={presentation}
        >
          <FeatureDetailProcess content={content} headingId={headingId} />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailBenefits": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      if (!content) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-benefits"
          presentation={presentation}
        >
          <FeatureDetailBenefits content={content} headingId={headingId} />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailMedia": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      if (!content) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-media"
          presentation={presentation}
        >
          <FeatureDetailMedia {...props} content={content} headingId={headingId} />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailRelated": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      const settings = parseFeatureDetailSettings(widget, presentation.preset);
      if (!content || !settings) return null;
      const features = resolveRelatedFeatures(props, settings.relatedFeaturePageIds);
      if (!features.length && !props.editorPreview) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-related"
          presentation={presentation}
        >
          <FeatureDetailRelated
            widget={widget}
            bootstrap={props.bootstrap}
            content={content}
            page={props.page}
            features={features}
            headingId={headingId}
            language={props.language}
            mediaById={props.mediaById}
          />
        </FeatureDetailWidgetFrame>
      );
    }
    case "featureDetailCta": {
      const content = parseFeatureDetailContent(widget, presentation.preset);
      if (!content) return null;
      return (
        <FeatureDetailWidgetFrame
          {...props}
          className="feature-detail-cta"
          presentation={presentation}
        >
          <FeatureDetailCta {...props} content={content} />
        </FeatureDetailWidgetFrame>
      );
    }
    default:
      return null;
  }
}
