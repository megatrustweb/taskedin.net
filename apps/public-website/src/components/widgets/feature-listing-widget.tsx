import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import { featureHighlightColors } from "@taskedin/shared-types-validation/section-background";
import type { CSSProperties } from "react";
import { pagePath } from "../../lib/i18n";
import { capabilityArtwork } from "../../lib/capability-artwork";
import { featureCardTitle, resolveFeatureCard } from "../../lib/feature-card";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { CapabilitySelector, CardCarousel } from "../interaction/collection-islands.client";
import { carouselLabels } from "../interaction/interaction-labels";
import { CmsLink } from "../ui/cms-link";
import { LocalizedNumber } from "../ui/localized-number";
import {
  ActionLink,
  configNumber,
  configText,
  contentItems,
  hasHeading,
  HomeWidgetFrame,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetActions,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import { FeatureBoardVisual } from "./home-product-visuals";
import { FeatureCategoryIcon } from "./feature-category-icon";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureListingWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, mediaById, widget } = props;
  if (
    widget.presentation.dispatch !== "home" ||
    widget.presentation.value.widgetKey !== "feature_listing"
  ) {
    return null;
  }
  const preset = widget.presentation.value.preset;
  const presentation = widget.presentation.value;
  const isBackdrop = preset === "useCasesSlider";
  const showNumber = isBackdrop && widget.config.showCardNumber !== false;
  const showDescription = !isBackdrop || widget.config.showCardDescription !== false;
  const showButton = !isBackdrop || widget.config.showCardButton !== false;
  const features = collections.features.filter((feature) => featureCardTitle(feature, language));
  const featuresByPageId = new Map(features.map((feature) => [feature.pageId, feature]));
  const highlights = contentItems(widget, "featureHighlights");
  if (!hasHeading(widget) && features.length === 0 && highlights.length === 0) return null;
  const artwork =
    preset === "capabilityColumns"
      ? capabilityArtwork(highlights, featuresByPageId, props.page, language, mediaById)
      : undefined;

  const sourceIndexes = highlights.length
    ? highlights.slice(0, preset === "capabilityColumns" ? 6 : undefined).map((_, index) => index)
    : preset === "capabilityColumns"
      ? features.slice(0, 5).map((_, index) => index)
      : features.map((_, index) => index);
  let visibleCount = 0;
  const renderedFeatures = sourceIndexes.flatMap((sourceIndex, index) => {
    const rawHighlight = highlights[index] ?? highlights[sourceIndex] ?? {};
    const reference = itemObject(rawHighlight);
    const featurePageId = configText(reference, "featurePageId");
    const feature = featurePageId
      ? featuresByPageId.get(featurePageId)
      : highlights.length
        ? undefined
        : features[sourceIndex];
    if (featurePageId && !feature) return [];
    const resolved = resolveFeatureCard(
      rawHighlight,
      featurePageId ? feature : undefined,
      preset,
      language,
      bootstrap.defaultLanguage,
      props
    );
    if (!resolved) return [];
    const { details, item: highlight } = resolved;
    const highlightObject = itemObject(highlight);
    const title =
      details?.title ||
      itemText(highlight ?? {}, "title") ||
      (feature ? featureCardTitle(feature, language) : "");
    const heading = itemText(highlight ?? {}, "heading") || title;
    const description = details?.description ?? itemText(highlight ?? {}, "description");
    const actionLabel = details?.actionLabel ?? itemText(highlight ?? {}, "actionLabel");
    const action =
      details?.action ??
      resolveRepeatedItemDestination({ bootstrap, language }, highlight ?? {}, "action");
    const boardTitle = itemText(highlight ?? {}, "boardTitle") || title;
    const mediaId =
      artwork?.get(configText(reference, "featurePresentationId")) ??
      details?.imageMediaId ??
      configText(highlightObject, "mediaId", "imageMediaId");
    const value = configText(reference, "tone");
    const custom = !isBackdrop && /^#[\da-f]{6}$/i.test(value);
    const tone = custom || Object.hasOwn(featureHighlightColors, value) ? value : "teal";
    if (!title && !heading && !(showDescription && description)) return [];
    visibleCount += 1;
    const routeable = Boolean(
      feature && (feature.page.slugAr.trim() || feature.page.slugEn.trim())
    );
    return [
      <article
        className="home-feature-card"
        data-category-card={details?.categoryIconKey ? true : undefined}
        data-tone={tone}
        style={custom ? ({ "--feature-card-accent": tone } as CSSProperties) : undefined}
        key={configText(reference, "id") || feature?.id || `${widget.id}-${index}`}
        role={preset === "capabilityColumns" ? "listitem" : undefined}
      >
        <div className="home-feature-card__expanded-panel">
          {isBackdrop && (showNumber || (title && title !== heading)) ? (
            <p className="home-feature-card__label">
              {showNumber ? (
                <span aria-hidden="true" className="home-feature-card__number">
                  <LocalizedNumber
                    language={language}
                    value={String(visibleCount).padStart(2, "0")}
                  />
                </span>
              ) : null}
              {title && title !== heading ? <span>{title}</span> : null}
            </p>
          ) : null}
          {showButton && details?.categoryIconKey && action ? (
            <a
              className="feature-category-card-link"
              aria-hidden="true"
              tabIndex={-1}
              href={action.href}
            />
          ) : null}
          <div className="home-feature-card__copy">
            {preset === "capabilityColumns" ? (
              <p className="home-feature-card__label">{title}</p>
            ) : null}
            <h3 className={preset === "capabilityColumns" ? "home-feature-card__title" : undefined}>
              {details?.categoryIconKey ? (
                <FeatureCategoryIcon
                  language={language}
                  mediaById={mediaById}
                  iconKey={details.categoryIconKey}
                  iconMediaId={details.iconMediaId}
                />
              ) : null}
              {(preset !== "capabilityColumns" || !action) && feature && routeable ? (
                <CmsLink
                  href={pagePath(feature.page, language, bootstrap.defaultLanguage)}
                  kind="internal"
                  state="enabled"
                  variant="text"
                >
                  {heading}
                </CmsLink>
              ) : (
                heading
              )}
            </h3>
            {showDescription && description ? (
              <FormattedManagedText
                className={
                  preset === "capabilityColumns"
                    ? "home-feature-card__description home-feature-card__copy-reveal"
                    : "home-feature-card__description"
                }
                text={description}
              />
            ) : null}
            {showButton && actionLabel && action ? (
              <div
                className={
                  preset === "capabilityColumns"
                    ? "home-feature-card__action home-feature-card__copy-reveal"
                    : "home-feature-card__action"
                }
              >
                <ActionLink
                  buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(reference, index))}
                  href={action.href}
                  label={actionLabel}
                  newTab={action.newTab}
                  variant="text"
                />
              </div>
            ) : null}
          </div>
          {mediaId ? (
            <WidgetMedia
              fallbackAlt={boardTitle || heading || title}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              required
              sizes={
                preset === "capabilityColumns"
                  ? "(max-width: 839px) 100vw, (max-width: 1199px) 55vw, 620px"
                  : "(max-width: 599px) 88vw, (max-width: 839px) 72vw, min(68vw, 680px)"
              }
              wrapperClassName="home-feature-card__media"
            />
          ) : (
            <FeatureBoardVisual
              items={
                Array.isArray(highlightObject.boardItems) ? highlightObject.boardItems : undefined
              }
              title={boardTitle}
            />
          )}
        </div>
      </article>
    ];
  });
  const direction = language === "ar" ? "rtl" : "ltr";

  return (
    <HomeWidgetFrame
      className={preset === "capabilityColumns" ? "home-capability-columns" : "home-use-cases-rail"}
      headingId={`${widget.id}-heading`}
      widget={widget}
      width={preset === "useCasesSlider" ? "full" : "content"}
    >
      <WidgetHeading widget={widget} />
      {preset === "capabilityColumns" ? (
        <CapabilitySelector
          direction={direction}
          initialIndex={configNumber(widget.config, "initialCapabilityIndex", 0)}
          intensity={presentation.intensity}
          sectionMotion={presentation.motion}
          widgetId={widget.id}
        >
          {renderedFeatures}
        </CapabilitySelector>
      ) : (
        <CardCarousel
          autoplay={widget.config.autoplay !== false}
          pauseOnHover={widget.config.pauseOnHover === true}
          pauseOnHold={widget.config.pauseOnHold !== false}
          autoplayAtCompact
          autoplayIntervalMs={configNumber(widget.config, "autoplayIntervalMs", 3000)}
          className="home-feature-list"
          initialIndex={1}
          direction={direction}
          draggable
          footerAction={<WidgetActions bootstrap={bootstrap} language={language} widget={widget} />}
          intensity={presentation.intensity}
          labels={carouselLabels(language, widget.config, widget.content)}
          loop={widget.config.loop !== false}
          pointerGlow
          sectionMotion={presentation.motion}
          showAutoplayControl={false}
          showCounter={widget.config.showCounter !== false}
          showPagination={false}
          stopAutoplayOnInteraction={false}
          variant="motion"
          widgetId={widget.id}
        >
          {renderedFeatures}
        </CardCarousel>
      )}
      {preset === "capabilityColumns" ? (
        <WidgetActions
          bootstrap={bootstrap}
          language={language}
          presentation="slideArrow"
          widget={widget}
        />
      ) : null}
    </HomeWidgetFrame>
  );
}
