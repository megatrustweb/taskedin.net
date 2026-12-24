import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import { resolveFeatureCard } from "../../lib/feature-card";
import {
  ActionLink,
  configNumber,
  configText,
  contentItems,
  hasRenderableWidgetMedia,
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetHeading,
  WidgetMedia,
  WidgetActions
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { FeatureCategoryIcon } from "./feature-category-icon";
import { CardCarousel } from "../interaction/collection-islands.client";
import { carouselLabels } from "../interaction/interaction-labels";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { SolutionTabsWidget } from "./solution-tabs-widget";
import { TestimonialCard } from "./testimonial-card";

const presetClasses = {
  showcaseSlider: "home-showcase-rail",
  testimonialCarousel: "home-testimonials"
} as const;

// Match the artwork slot inside the showcase rail, excluding card padding and borders.
const showcaseImageSizes = [
  "(width < 600px) clamp(150px, calc(52.63vw - 58px), 222px)",
  "(width < 840px) clamp(186px, calc(35vw - 38px), 230px)",
  "(width < 1200px) clamp(206px, calc(25vw - 38px), 242px)",
  "(width < 1600px) clamp(218px, calc(21vw - 38px), 250px)",
  "clamp(250px, calc(17vw - 38px), 258px)"
].join(", ");

export function CardsGridWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, mediaById, widget } = props;
  if (
    widget.presentation.dispatch !== "home" ||
    widget.presentation.value.widgetKey !== "cards_grid"
  ) {
    return null;
  }
  const preset = widget.presentation.value.preset;
  if (preset === "featuresWheelV2") return null;
  if (preset === "solutionTabs") return <SolutionTabsWidget {...props} />;
  const presentation = widget.presentation.value;
  const rawItems =
    preset === "testimonialCarousel"
      ? contentItems(widget, "testimonials", "cards_grid", "items")
      : contentItems(widget, "cards_grid", "cards", "items");
  const features = new Map(collections.features.map((feature) => [feature.pageId, feature]));
  const items = rawItems.flatMap((rawItem) => {
    const reference = itemObject(rawItem);
    const featurePageId = preset === "showcaseSlider" ? configText(reference, "featurePageId") : "";
    const feature = features.get(featurePageId);
    if (featurePageId && !feature) return [];
    const resolved =
      preset === "showcaseSlider"
        ? resolveFeatureCard(rawItem, feature, preset, language, bootstrap.defaultLanguage, props)
        : { item: rawItem, details: undefined };
    if (!resolved) return [];
    const { details, item } = resolved;
    const object = itemObject(item);
    const title = details?.title ?? itemText(item, "title", "label", "name");
    const description = details?.description ?? itemText(item, "description", "body", "quote");
    const mediaId = details?.imageMediaId ?? configText(object, "mediaId", "imageMediaId");
    const iconMediaId = details?.iconMediaId ?? configText(object, "iconMediaId", "iconId");
    const actionLabel = details?.actionLabel ?? itemText(item, "ctaLabel", "buttonLabel");
    const action = details?.action ?? resolveRepeatedItemDestination({ bootstrap, language }, item);
    return title ||
      description ||
      (actionLabel && action) ||
      hasRenderableWidgetMedia({ fallbackAlt: title, language, mediaById, mediaId })
      ? [
          {
            item,
            id: configText(reference, "id"),
            title,
            description,
            mediaId,
            iconMediaId,
            categoryIconKey: details?.categoryIconKey,
            actionLabel,
            action
          }
        ]
      : [];
  });
  if (!hasHeading(widget) && items.length === 0 && !hasSafeWidgetAction(props)) return null;

  const renderedItems = items.map(
    (
      { item, id, title, description, mediaId, iconMediaId, categoryIconKey, actionLabel, action },
      index
    ) => {
      if (preset === "testimonialCarousel") {
        return (
          <TestimonialCard
            key={id || `${widget.id}-${index}`}
            index={index}
            item={item}
            description={description}
            mediaId={mediaId}
            language={language}
            mediaById={mediaById}
            widget={widget}
          />
        );
      }

      const media = (
        <WidgetMedia
          fallbackAlt={title}
          language={language}
          mediaById={mediaById}
          mediaId={mediaId}
          resilient={preset === "showcaseSlider"}
          sizes={showcaseImageSizes}
          wrapperClassName="home-card__media"
        />
      );

      const cardContent = (
        <>
          {preset === "showcaseSlider" ? null : media}
          <div className="home-card__body">
            {title ? (
              <h3 className={preset === "showcaseSlider" ? "home-card__badge" : undefined}>
                {categoryIconKey ? (
                  <FeatureCategoryIcon
                    language={language}
                    mediaById={mediaById}
                    iconKey={categoryIconKey}
                    iconMediaId={iconMediaId}
                  />
                ) : preset === "showcaseSlider" && iconMediaId ? (
                  <WidgetMedia
                    decorative
                    fallbackAlt=""
                    language={language}
                    mediaById={mediaById}
                    mediaId={iconMediaId}
                    resilient
                    sizes="20px"
                    wrapperClassName="home-card__badge-icon"
                  />
                ) : null}
                <span>{title}</span>
              </h3>
            ) : null}
            {description ? (
              preset === "showcaseSlider" ? (
                <FormattedManagedText
                  className="home-card__description"
                  intensity={presentation.intensity}
                  sectionMotion={presentation.motion}
                  text={description}
                />
              ) : (
                <p>{description}</p>
              )
            ) : null}
            {preset === "showcaseSlider" ? null : action ? (
              <ActionLink
                buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(item, index))}
                href={action.href}
                label={actionLabel}
                newTab={action.newTab}
                variant="text"
              />
            ) : null}
          </div>
          {preset === "showcaseSlider" ? media : null}
        </>
      );
      const key = `${id || title || widget.id}-${index}`;
      if (preset === "showcaseSlider" && actionLabel && action) {
        // Keep links within a formatted description independent of the whole-card link.
        if (categoryIconKey) {
          return (
            <article className="home-card home-card--link" data-card-index={index} key={key}>
              <a
                className="feature-category-card-link"
                href={action.href}
                aria-label={title || actionLabel}
              />
              {cardContent}
            </article>
          );
        }
        const newTab = action.kind === "external" && action.newTab;
        return (
          <a
            aria-label={title || undefined}
            className="home-card home-card--link"
            data-card-index={index}
            href={action.href}
            key={key}
            rel={newTab ? "noopener noreferrer" : undefined}
            target={newTab ? "_blank" : undefined}
          >
            {cardContent}
          </a>
        );
      }
      return (
        <article className="home-card" data-card-index={index} key={key}>
          {cardContent}
        </article>
      );
    }
  );
  const direction = language === "ar" ? "rtl" : "ltr";

  return (
    <HomeWidgetFrame
      className={presetClasses[preset]}
      headingId={`${widget.id}-heading`}
      widget={widget}
      width={preset === "showcaseSlider" ? "full" : "content"}
    >
      <WidgetHeading widget={widget} />
      {preset === "showcaseSlider" && items.length === 0 ? (
        <div className="home-showcase-rail__empty-actions">
          <WidgetActions {...props} />
        </div>
      ) : (
        <CardCarousel
          autoplay={
            preset === "showcaseSlider" || preset === "testimonialCarousel"
              ? widget.config.autoplay !== false
              : widget.config.autoplay === true
          }
          pauseOnHover={widget.config.pauseOnHover === true}
          pauseOnHold={widget.config.pauseOnHold !== false}
          autoplayAtCompact={preset === "showcaseSlider" || preset === "testimonialCarousel"}
          autoplayIntervalMs={
            preset === "showcaseSlider"
              ? configNumber(widget.config, "autoplayIntervalMs", 3500)
              : configNumber(widget.config, "autoplayIntervalMs", 6000)
          }
          className="home-card-rail"
          direction={direction}
          draggable={preset === "showcaseSlider" || preset === "testimonialCarousel"}
          footerAction={preset === "showcaseSlider" ? <WidgetActions {...props} /> : null}
          intensity={presentation.intensity}
          labels={carouselLabels(language, widget.config, widget.content)}
          loop={
            preset === "showcaseSlider" || preset === "testimonialCarousel"
              ? widget.config.loop !== false
              : false
          }
          pointerGlow={preset === "showcaseSlider"}
          preloadShowcaseImages={preset === "showcaseSlider"}
          sectionMotion={presentation.motion}
          showAutoplayControl={false}
          showCounter={preset === "showcaseSlider"}
          showPagination={preset !== "showcaseSlider"}
          stopAutoplayOnInteraction={
            preset !== "showcaseSlider" && preset !== "testimonialCarousel"
          }
          variant={preset === "testimonialCarousel" ? "snap" : "default"}
          widgetId={widget.id}
        >
          {renderedItems}
        </CardCarousel>
      )}
    </HomeWidgetFrame>
  );
}
