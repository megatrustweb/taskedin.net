import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import { ArrowUpRight } from "lucide-react";
import { resolveFeatureCard } from "../../lib/feature-card";
import { FeatureCategoryIcon } from "./feature-category-icon";

import {
  configNumber,
  configText,
  contentItems,
  contentObject,
  contentText,
  HomeWidgetFrame,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { FeatureOptionWheelIsland } from "../interaction/home-interaction-islands.client";
import type { FeatureWheelItem } from "../interaction/feature-wheel-types";
import { MagneticAction } from "../interaction/magnetic-action.client";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ActionLink } from "./home-widget-helpers";
import { SectionHeading } from "../ui/section-heading";

export function FeaturesWheelWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, editorPreview = false, language, mediaById, widget } = props;
  if (
    widget.presentation.dispatch !== "home" ||
    widget.presentation.value.widgetKey !== "cards_grid" ||
    widget.presentation.value.preset !== "featuresWheelV2"
  ) {
    return null;
  }

  const presentation = widget.presentation.value;
  const rawItems = contentItems(widget, "cards_grid", "cards", "items");
  const features = new Map(collections.features.map((feature) => [feature.pageId, feature]));
  const items = rawItems.flatMap<FeatureWheelItem>((rawItem, index) => {
    const reference = itemObject(rawItem);
    const id = configText(reference, "id") || `${widget.id}-feature-${index}`;
    const featurePageId = configText(reference, "featurePageId");
    const feature = features.get(featurePageId);
    if (featurePageId && !feature) return [];
    const resolved = resolveFeatureCard(
      rawItem,
      feature,
      "featuresWheelV2",
      language,
      bootstrap.defaultLanguage,
      props
    );
    if (!resolved) return [];
    const { details, item } = resolved;
    const object = itemObject(item);
    const title = details?.title ?? itemText(item, "title", "label", "name");
    const description = details?.description ?? itemText(item, "description", "body");
    const mediaId = details?.imageMediaId ?? configText(object, "imageMediaId", "mediaId");
    const actionLabel = details?.actionLabel ?? itemText(item, "ctaLabel", "buttonLabel");
    const action = details?.action ?? resolveRepeatedItemDestination({ bootstrap, language }, item);
    if (!title && !description && !mediaId && !(actionLabel && action)) return [];
    const actionLink =
      action && actionLabel ? (
        <ActionLink
          buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(reference, index))}
          content={
            <>
              <span>{actionLabel}</span>
              <ArrowUpRight aria-hidden size={18} strokeWidth={2} />
            </>
          }
          eventName="public_feature_wheel_click"
          eventParams={{ featureId: id, featureIndex: index + 1 }}
          href={action.href}
          label={actionLabel}
          newTab={action.newTab}
        />
      ) : null;

    const number =
      widget.config.showCardIndex !== false ? (
        <p className="features-wheel-card__index" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </p>
      ) : null;
    const panel = (
      <article
        className="features-wheel-card"
        data-feature-id={id}
        data-category-card={details?.categoryIconKey ? true : undefined}
      >
        {details?.categoryIconKey && action ? (
          <a
            href={action.href}
            aria-hidden="true"
            tabIndex={-1}
            className="feature-category-card-link"
          />
        ) : null}
        <div className="features-wheel-card__copy">
          {details?.categoryIconKey ? (
            <div className="features-wheel-card__category">
              <FeatureCategoryIcon
                language={language}
                mediaById={mediaById}
                iconKey={details.categoryIconKey}
                iconMediaId={details.iconMediaId}
              />
              {number}
            </div>
          ) : (
            number
          )}
          {title ? <h3>{title}</h3> : null}
          {description ? (
            <FormattedManagedText
              className="features-wheel-card__description"
              intensity={presentation.intensity}
              sectionMotion={presentation.motion}
              text={description}
            />
          ) : null}
          {actionLink ? <MagneticAction>{actionLink}</MagneticAction> : null}
        </div>
        <div className="features-wheel-card__visual" aria-hidden={!mediaId || undefined}>
          <span aria-hidden="true" className="features-wheel-card__orb" />
          {mediaId ? (
            <WidgetMedia
              fallbackAlt={title}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              resilient
              sizes="auto, (max-width: 599px) calc(100vw - 64px), (max-width: 839px) 45vw, min(32vw, 380px)"
              wrapperClassName="features-wheel-card__media"
            />
          ) : null}
        </div>
      </article>
    );
    return [{ id, label: title || `${index + 1}`, panel }];
  });

  if (widget.config.showTerminalCard !== false) {
    const terminalCard = contentObject(widget, "terminalCard");
    const terminalTitle = configText(terminalCard, "title");
    const terminalWheelLabel = configText(terminalCard, "wheelLabel") || terminalTitle;
    const terminalActionLabel = configText(terminalCard, "ctaLabel", "buttonLabel");
    const terminalAction = resolveRepeatedItemDestination({ bootstrap, language }, terminalCard);
    if (terminalWheelLabel && (terminalTitle || (terminalActionLabel && terminalAction))) {
      const terminalId = `${widget.id}-see-all-features`;
      const terminalActionLink =
        terminalAction && terminalActionLabel ? (
          <ActionLink
            buttonStyle={blockButtonStyle(widget.config, "terminal")}
            content={
              <>
                <span>{terminalActionLabel}</span>
                <ArrowUpRight aria-hidden size={18} strokeWidth={2} />
              </>
            }
            eventName="public_feature_wheel_terminal_click"
            eventParams={{ featureId: "see-all-features", featureIndex: items.length + 1 }}
            href={terminalAction.href}
            label={terminalActionLabel}
            newTab={terminalAction.newTab}
          />
        ) : null;
      items.push({
        id: terminalId,
        kind: "terminal",
        label: terminalWheelLabel,
        panel: (
          <article
            className="features-wheel-card features-wheel-card--terminal"
            data-feature-terminal-card="true"
          >
            <div className="features-wheel-card__copy">
              {terminalTitle ? <h3>{terminalTitle}</h3> : null}
              {terminalActionLink ? <MagneticAction>{terminalActionLink}</MagneticAction> : null}
            </div>
          </article>
        )
      });
    }
  }

  const direction = language === "ar" ? "rtl" : "ltr";
  const eyebrow = contentText(widget, "eyebrow", "kicker");
  const title = contentText(widget, "title", "heading");
  if (!title && !eyebrow && items.length === 0) return null;
  const wheelLabel =
    contentText(widget, "carouselLabel") ||
    (language === "ar" ? "اختر ميزة من Taskedin" : "Choose a Taskedin feature");
  const presentationLabel =
    contentText(widget, "immersivePresentationLabel") ||
    (language === "ar" ? "مستكشف المميزات بملء الشاشة" : "Full-screen feature explorer");
  const initialIndex = configNumber(widget.config, "initialCardIndex", 0);
  const headingId = `${widget.id}-heading`;

  return (
    <HomeWidgetFrame
      className="home-features-wheel-v2"
      headingId={headingId}
      widget={widget}
      width="full"
    >
      {items.length > 0 ? (
        <div aria-label={presentationLabel} className="home-features-wheel-v2__contained">
          <FeatureOptionWheelIsland
            ariaLabel={wheelLabel}
            direction={direction}
            editorPreview={editorPreview}
            heading={
              title ? (
                <SectionHeading
                  eyebrow={eyebrow}
                  id={headingId}
                  intensity={presentation.intensity}
                  sectionMotion={presentation.motion}
                  title={title}
                />
              ) : undefined
            }
            initialIndex={initialIndex}
            intensity={presentation.intensity}
            items={items}
            sectionMotion={presentation.motion}
            widgetId={widget.id}
          />
        </div>
      ) : null}
    </HomeWidgetFrame>
  );
}
