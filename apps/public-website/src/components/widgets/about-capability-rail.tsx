import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import { capabilityColors } from "@taskedin/shared-types-validation/section-background";
import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { resolveFeatureCard } from "../../lib/feature-card";
import { AboutCapabilitySelector } from "../interaction/collection-islands.client";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { SectionHeading } from "../ui/section-heading";
import { AboutWidgetFrame, aboutPresentation } from "./about-layout";
import { FeatureCategoryIcon } from "./feature-category-icon";
import {
  ActionLink,
  configText,
  contentItems,
  contentText,
  hasHeading,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  resolvedWidgetAction,
  WidgetActions,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

const tones = ["purple", "teal", "orange", "green", "lavender"];

function CapabilityHeader(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const presentation = aboutPresentation(widget);
  const description = contentText(widget, "description", "subtitle", "summary");
  return (
    <div className="about-capabilities__intro">
      <SectionHeading
        accentText={contentText(widget, "accentText")}
        eyebrow={contentText(widget, "eyebrow", "kicker")}
        id={`${widget.id}-heading`}
        intensity={presentation.intensity}
        level={2}
        sectionMotion={presentation.motion}
        title={contentText(widget, "title", "heading")}
      />
      <div className="about-capabilities__copy">
        {description ? <FormattedManagedText text={description} /> : null}
        <WidgetActions {...props} presentation="slideArrow" />
      </div>
    </div>
  );
}

export function AboutCapabilityRail(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, mediaById, widget } = props;
  const presentation = aboutPresentation(widget);
  const primary = resolvedWidgetAction(props, "primary");
  const cards = contentItems(widget, "cards_grid", "cards", "items").flatMap((item, index) => {
    const object = itemObject(item);
    const pageId = configText(object, "featurePageId");
    const feature = pageId
      ? collections.features.find(({ page }) => page.id === pageId)
      : undefined;
    if (pageId && !feature) return [];
    const resolved = resolveFeatureCard(
      item,
      feature,
      "aboutCapabilities",
      language,
      bootstrap.defaultLanguage,
      { collections, mediaById }
    );
    if (!resolved) return [];
    const { details } = resolved;
    const title = details?.title || itemText(item, "title", "label", "heading");
    if (!title) return [];
    const heading = details ? "" : itemText(item, "heading");
    const description = details?.description ?? itemText(item, "description", "body");
    const mediaId = details?.imageMediaId ?? configText(object, "mediaId", "imageMediaId");
    const iconMediaId = details?.iconMediaId ?? configText(object, "iconMediaId");
    const iconKey = details?.categoryIconKey ?? "";
    const tone = configText(object, "tone") || tones[index % tones.length];
    const color =
      tone && Object.hasOwn(capabilityColors, tone)
        ? capabilityColors[tone as keyof typeof capabilityColors]
        : tone;
    const label = details?.actionLabel || itemText(item, "ctaLabel", "buttonLabel");
    const action = details
      ? details.action
      : (resolveRepeatedItemDestination(props, item) ?? primary);
    const key = configText(object, "id") || String(index);
    return (
      <details
        className="about-capability-card"
        key={key}
        open={index === 0}
        data-tone={tone}
        style={
          color && /^#[a-f0-9]{6}$/i.test(color)
            ? ({ "--about-stripe": color } as CSSProperties)
            : undefined
        }
      >
        <summary>
          <span className="about-capability-card__tag">
            {iconMediaId || iconKey ? (
              <FeatureCategoryIcon
                iconKey={iconKey}
                iconMediaId={iconMediaId}
                language={language}
                mediaById={mediaById}
              />
            ) : null}
            {String(index + 1).padStart(2, "0")} ·{" "}
            {heading || (language === "ar" ? "ميزة" : "Feature")}
          </span>
          <h3>{title}</h3>
        </summary>
        <div className="about-capability-card__panel">
          {description ? <FormattedManagedText text={description} /> : null}
          {mediaId ? (
            <WidgetMedia
              fallbackAlt={title}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              sizes="300px"
              wrapperClassName="about-capability-card__media"
            />
          ) : null}
          {action && label ? (
            <div className="about-capability-card__link">
              <ActionLink
                buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(item, index))}
                href={action.href}
                label={label}
                newTab={action.newTab}
                variant="text"
              />
              <ArrowRight aria-hidden size={16} />
            </div>
          ) : null}
        </div>
      </details>
    );
  });
  if (!cards.length && !hasHeading(widget)) return null;
  return (
    <AboutWidgetFrame
      className="about-cards about-cards--aboutCapabilities"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <CapabilityHeader {...props} />
      {cards.length ? (
        <AboutCapabilitySelector
          autoplay={widget.config.autoplay !== false}
          pauseOnHover={widget.config.pauseOnHover === true}
          pauseOnHold={widget.config.pauseOnHold !== false}
          loop={widget.config.loop !== false}
          interval={
            typeof widget.config.autoplayIntervalMs === "number"
              ? widget.config.autoplayIntervalMs
              : 5000
          }
          direction={language === "ar" ? "rtl" : "ltr"}
          intensity={presentation.intensity}
          sectionMotion={presentation.motion}
          widgetId={widget.id}
        >
          {cards}
        </AboutCapabilitySelector>
      ) : null}
    </AboutWidgetFrame>
  );
}
