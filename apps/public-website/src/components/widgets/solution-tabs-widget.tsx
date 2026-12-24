import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import {
  carouselLabels,
  solutionTabItemLabel,
  solutionTabsLabel
} from "../interaction/interaction-labels";
import { SolutionTabsIsland } from "../interaction/home-interaction-islands.client";
import type { JsonObject } from "../../lib/types";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import {
  ActionLink,
  configNumber,
  configText,
  contentItems,
  contentText,
  hasHeading,
  hasRenderableWidgetMedia,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import { SolutionProductVisual } from "./home-product-visuals";
import type { WidgetBlockProps } from "./widget-types";

const solutionTones = new Set(["teal", "purple", "blue", "rose", "green"]);

function solutionTone(value: unknown) {
  if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) return value as `#${string}`;
  return typeof value === "string" && solutionTones.has(value)
    ? (value as "teal" | "purple" | "blue" | "rose" | "green")
    : "teal";
}

function solutionSlides(
  props: Pick<WidgetBlockProps, "language" | "mediaById">,
  item: JsonObject,
  itemId: string,
  fallbackAlt: string
) {
  const rawSlides = Array.isArray(item.slides) ? item.slides : [];
  const slides = rawSlides.flatMap((rawSlide, index) => {
    const slide = itemObject(rawSlide);
    const mediaId = configText(slide, "mediaId", "imageMediaId");
    if (
      !hasRenderableWidgetMedia({
        fallbackAlt,
        language: props.language,
        mediaById: props.mediaById,
        mediaId
      })
    ) {
      return [];
    }
    return [
      {
        id: configText(slide, "id") || `${itemId}-slide-${index + 1}`,
        label: itemText(slide, "label", "title") || fallbackAlt,
        media: (
          <WidgetMedia
            fallbackAlt={fallbackAlt}
            language={props.language}
            mediaById={props.mediaById}
            mediaId={mediaId}
            resilient
            sizes="(max-width: 839px) 92vw, (max-width: 1199px) 62vw, 820px"
            wrapperClassName="home-solution-slider__media"
          />
        )
      }
    ];
  });
  if (slides.length > 0) return slides;

  const legacyMediaId = configText(item, "mediaId", "imageMediaId");
  if (
    hasRenderableWidgetMedia({
      fallbackAlt,
      language: props.language,
      mediaById: props.mediaById,
      mediaId: legacyMediaId
    })
  ) {
    return [
      {
        id: `${itemId}-legacy-media`,
        label: fallbackAlt,
        media: (
          <WidgetMedia
            fallbackAlt={fallbackAlt}
            language={props.language}
            mediaById={props.mediaById}
            mediaId={legacyMediaId}
            resilient
            sizes="(max-width: 839px) 92vw, (max-width: 1199px) 62vw, 820px"
            wrapperClassName="home-solution-slider__media"
          />
        )
      }
    ];
  }

  const visual = itemObject(item.visual);
  return [
    {
      id: `${itemId}-legacy-visual`,
      label: fallbackAlt,
      media: <SolutionProductVisual language={props.language} model={visual} />
    }
  ];
}

export function SolutionTabsWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, mediaById, widget } = props;
  const presentation = widget.presentation.value;
  if (
    !presentation ||
    widget.presentation.dispatch !== "home" ||
    presentation.widgetKey !== "cards_grid" ||
    presentation.preset !== "solutionTabs"
  ) {
    return null;
  }

  const rawItems = contentItems(widget, "solutions", "tabs", "cards_grid", "items");
  const items = rawItems.filter((item) => {
    const object = itemObject(item);
    const title = itemText(item, "title", "label", "name");
    const description = itemText(item, "description", "body");
    const actionLabel = itemText(item, "ctaLabel", "buttonLabel");
    const action = resolveRepeatedItemDestination({ bootstrap, language }, item);
    const mediaId = configText(object, "mediaId", "imageMediaId");
    const hasMedia = hasRenderableWidgetMedia({
      fallbackAlt: title,
      language,
      mediaById,
      mediaId
    });
    const hasVisual = Object.keys(itemObject(object.visual)).length > 0;
    return Boolean(
      title || description || object.slides || hasMedia || hasVisual || (actionLabel && action)
    );
  });
  if (!hasHeading(widget) && items.length === 0 && !hasSafeWidgetAction(props)) return null;

  const fallbackLabel = contentText(widget, "solutionTabFallbackLabel", "solutionFallbackLabel");
  const labels = carouselLabels(language, widget.config, widget.content);
  const direction = language === "ar" ? "rtl" : "ltr";

  return (
    <HomeWidgetFrame
      className="home-solution-tabs"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="content"
    >
      <WidgetHeading widget={widget} />
      <SolutionTabsIsland
        autoplay={widget.config.autoplay !== false}
        loop={widget.config.loop !== false}
        pauseOnHover={widget.config.pauseOnHover === true}
        pauseOnHold={widget.config.pauseOnHold !== false}
        autoplayIntervalMs={configNumber(widget.config, "autoplayIntervalMs", 5_000)}
        direction={direction}
        intensity={presentation.intensity}
        items={items.map((item, index) => {
          const object = itemObject(item);
          const id = configText(object, "id") || `${widget.id}-solution-${index + 1}`;
          const title = itemText(item, "title", "label", "name");
          const description = itemText(item, "description", "body");
          const actionLabel = itemText(item, "ctaLabel", "buttonLabel");
          const action = resolveRepeatedItemDestination({ bootstrap, language }, item);
          const tags = Array.isArray(object.tags)
            ? object.tags.filter(
                (tag): tag is string => typeof tag === "string" && Boolean(tag.trim())
              )
            : [];
          const label = solutionTabItemLabel(
            language,
            widget.config,
            itemText(item, "tabLabel", "title", "label", "name"),
            index,
            fallbackLabel
          );
          return {
            content: (
              <>
                {itemText(item, "eyebrow") ? (
                  <p className="home-card__meta">{itemText(item, "eyebrow")}</p>
                ) : null}
                {title ? <h3>{title}</h3> : null}
                {description ? (
                  <FormattedManagedText
                    className="home-solution-panel__description"
                    intensity={presentation.intensity}
                    sectionMotion={presentation.motion}
                    text={description}
                  />
                ) : null}
                {tags.length > 0 ? (
                  <ul className="home-solution-panel__tags">
                    {tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                ) : null}
                {action ? (
                  <ActionLink
                    buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(item, index))}
                    href={action.href}
                    label={actionLabel}
                    newTab={action.newTab}
                  />
                ) : null}
              </>
            ),
            id,
            label,
            slides: solutionSlides({ language, mediaById }, object, id, title || label),
            tone: solutionTone(object.tone)
          };
        })}
        label={solutionTabsLabel(language, widget.config)}
        sectionMotion={presentation.motion}
        sliderLabels={labels}
        widgetId={widget.id}
      />
    </HomeWidgetFrame>
  );
}
