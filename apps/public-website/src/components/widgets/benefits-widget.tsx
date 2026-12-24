import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { ArrowRight } from "lucide-react";

import {
  ActionLink,
  configText,
  contentItems,
  contentObject,
  contentText,
  hasHeading,
  hasRenderableWidgetMedia,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetActions,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { AnalyticsProductVisual, LeadershipProductVisual } from "./home-product-visuals";
import { BlockIcon } from "../ui/block-icon";
import { ChecklistMark } from "../ui/checklist-mark";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { LocalizedTextWithNumbers } from "../ui/localized-number";
import { ManagedText } from "../ui/managed-text";

export function BenefitsWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, mediaById, widget } = props;
  if (
    widget.presentation.dispatch !== "home" ||
    widget.presentation.value.widgetKey !== "benefits"
  ) {
    return null;
  }
  const { preset, intensity, motion } = widget.presentation.value;
  // Numbered Split can still contain saved checklist rows in older snapshots.
  const items = preset === "mediaSplit" ? contentItems(widget, "benefits", "items") : [];
  const mediaId = configText(widget.config, "mediaId", "imageMediaId");
  const visual = contentObject(widget, "visual");
  const impactMetrics = preset === "editorialFeature" ? contentItems(widget, "impactMetrics") : [];
  const hasAction = hasSafeWidgetAction({ bootstrap, language, widget });
  const benefitItems = items.flatMap((item, index) => {
    const object = itemObject(item);
    const action = resolveRepeatedItemDestination({ bootstrap, language }, item);
    const title =
      itemText(item, "title", "label") || (action ? itemText(item, "ctaLabel", "buttonLabel") : "");
    const description = itemText(item, "description", "body");
    const iconMediaId = configText(object, "iconMediaId");
    const iconKey = configText(object, "iconKey");
    if (!title && !description) return [];
    const heading = <ManagedText intensity={intensity} sectionMotion={motion} text={title} />;
    return (
      <li key={configText(object, "id") || `${title || widget.id}-${index}`}>
        <span className="home-benefit-list__check" aria-hidden="true">
          {iconMediaId &&
          hasRenderableWidgetMedia({
            mediaById,
            mediaId: iconMediaId,
            language,
            fallbackAlt: title
          }) ? (
            <WidgetMedia
              mediaById={mediaById}
              mediaId={iconMediaId}
              language={language}
              sizes="28px"
              decorative
              fallbackAlt={title}
            />
          ) : isBlockIconKey(iconKey) && iconKey !== "badge-check" ? (
            <BlockIcon iconKey={iconKey} size={26} />
          ) : (
            <ChecklistMark size={26} />
          )}
        </span>
        <div>
          {title ? (
            <h3>
              {action ? (
                <ActionLink
                  href={action.href}
                  label={title}
                  newTab={action.newTab}
                  variant="text"
                  content={
                    <>
                      <span>{heading}</span>
                      <ArrowRight aria-hidden="true" size={16} />
                    </>
                  }
                />
              ) : (
                heading
              )}
            </h3>
          ) : null}
          {description ? (
            <FormattedManagedText text={description} intensity={intensity} sectionMotion={motion} />
          ) : null}
        </div>
      </li>
    );
  });

  if (
    !hasHeading(widget) &&
    !benefitItems.length &&
    !impactMetrics.length &&
    !hasAction &&
    !mediaId
  ) {
    return null;
  }

  return (
    <HomeWidgetFrame
      className={preset === "mediaSplit" ? "home-media-split" : "home-editorial-feature"}
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="home-split-layout">
        <div className="home-split-layout__copy">
          <WidgetHeading widget={widget} />
          {benefitItems.length > 0 ? (
            <ul className="home-benefit-list home-benefit-list--checklist">{benefitItems}</ul>
          ) : null}
          {impactMetrics.length ? (
            <div className="home-impact-metrics" role="list">
              {impactMetrics.map((metric, index) => {
                const object = itemObject(metric);
                const value = configText(object, "value");
                const label = configText(object, "label");
                return value || label ? (
                  <div key={`${value}-${index}`} role="listitem">
                    {value ? (
                      <strong>
                        <LocalizedTextWithNumbers language={language} text={value} />
                      </strong>
                    ) : null}
                    {label ? <span>{label}</span> : null}
                  </div>
                ) : null;
              })}
            </div>
          ) : null}
          <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
        </div>
        <div className="home-split-layout__media">
          {mediaId ? (
            <WidgetMedia
              fallbackAlt={contentText(widget, "mediaAlt", "title")}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              required
              resilient
              sizes="(max-width: 839px) 100vw, (max-width: 1199px) 48vw, 620px"
              wrapperClassName="home-decision-media"
            />
          ) : Object.keys(visual).length ? (
            preset === "mediaSplit" ? (
              <AnalyticsProductVisual language={language} model={visual} />
            ) : (
              <LeadershipProductVisual language={language} model={visual} />
            )
          ) : (
            <WidgetMedia
              fallbackAlt={contentText(widget, "mediaAlt", "title")}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              required
              wrapperClassName="home-decision-media"
            />
          )}
        </div>
      </div>
    </HomeWidgetFrame>
  );
}
