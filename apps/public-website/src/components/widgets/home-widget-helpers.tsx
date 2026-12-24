import type { PublicMedia } from "@taskedin/shared-types-validation";
import {
  blockButtonStyle,
  type BlockButtonStyle
} from "@taskedin/shared-types-validation/button-styles";
import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { asArray, asObject, configText, localizedString, stringFrom } from "../../lib/i18n";
import { resolvePublicCtaDestination } from "../../lib/public-cta";
import { selectPublicMedia } from "../../lib/public-media";
import type { JsonObject, JsonValue, PublicExternalLink, SupportedLanguage } from "../../lib/types";
import { AntigravityBackground } from "../interaction/background-islands.client";
import { MotionBoundary } from "../interaction/motion-boundary";
import { ChecklistArtwork } from "./checklist-artwork";
import { BackgroundDecoration } from "../ui/background-decoration";
import { CmsLink } from "../ui/cms-link";
import { CmsMedia } from "../ui/cms-media";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { SectionHeading } from "../ui/section-heading";
import { ManagedText } from "../ui/managed-text";
import { ResilientCmsMedia } from "../ui/resilient-cms-media.client";
import { ScrollMask } from "../ui/scroll-mask";
import { SectionShell } from "../ui/section-shell";
import type {
  HomeCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

export function focusedPresentation(
  widget: PublicWidgetViewModel
): HomeCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "home") {
    throw new Error(`Focused renderer received legacy widget ${widget.key}`);
  }
  return widget.presentation.value;
}

export function contentText(widget: PublicWidgetViewModel, ...keys: string[]) {
  for (const source of [widget.content, widget.fallbackContent]) {
    for (const key of keys) {
      const value = stringFrom(source[key]).trim();
      if (value) return value;
    }
  }
  return "";
}

export { configText };

export function contentItems(widget: PublicWidgetViewModel, ...keys: string[]) {
  for (const source of [widget.content, widget.fallbackContent]) {
    for (const key of keys) {
      const value = asArray(source[key]);
      if (value.length > 0) return value;
    }
  }
  return [];
}

export function contentObject(widget: PublicWidgetViewModel, ...keys: string[]) {
  for (const source of [widget.content, widget.fallbackContent]) {
    for (const key of keys) {
      const value = asObject(source[key]);
      if (Object.keys(value).length > 0) return value;
    }
  }
  return {};
}

export function configNumber(config: JsonObject, key: string, fallback = 0) {
  const value = config[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function phraseText(value: JsonValue) {
  if (typeof value === "string") return value.trim();
  const object = asObject(value);
  return stringFrom(object.text).trim() || stringFrom(object.label).trim();
}

export function contentPhrases(widget: PublicWidgetViewModel) {
  const keys = ["heroPhrases", "rotatingPhrases", "phrases"];
  for (const source of [widget.content, widget.fallbackContent]) {
    for (const key of keys) {
      const phrases = asArray(source[key]).map(phraseText).filter(Boolean);
      if (phrases.length > 0) return phrases;
    }
  }
  return [];
}

export function itemText(item: JsonValue, ...keys: string[]) {
  const object = asObject(item);
  for (const key of keys) {
    const value = stringFrom(object[key]).trim();
    if (value) return value;
  }
  return "";
}

export function itemObject(item: JsonValue) {
  return asObject(item);
}

export function usefulItems(items: JsonValue[], ...keys: string[]) {
  return items.filter((item) => keys.some((key) => Boolean(itemText(item, key))));
}

export function hasHeading(widget: PublicWidgetViewModel) {
  return Boolean(
    contentText(widget, "title", "heading") ||
    contentText(widget, "description", "subtitle") ||
    contentText(widget, "eyebrow", "kicker")
  );
}

export function HomeWidgetFrame({
  children,
  className,
  headingId,
  maskMark,
  widget,
  width = "content"
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  maskMark?: ReactNode;
  widget: PublicWidgetViewModel;
  width?: "content" | "full" | "narrow";
}>) {
  const presentation = focusedPresentation(widget);
  const labelledBy = contentText(widget, "title", "heading") ? headingId : undefined;
  const homeHero = presentation.widgetKey === "hero" && presentation.preset === "homeHeroV2";
  const magneticIntegrationsDecoration =
    presentation.widgetKey === "logo_grid" && presentation.preset === "integrationsOrbit";
  const antigravityBackground =
    presentation.widgetKey === "benefits" && presentation.preset === "editorialFeature";
  const stellarVisibilityBackground =
    presentation.widgetKey === "benefits" && presentation.preset === "mediaSplit";
  const split =
    magneticIntegrationsDecoration || antigravityBackground || stellarVisibilityBackground
      ? presentation
      : undefined;
  const ownsCompleteBackground =
    presentation.widgetKey === "cards_grid" &&
    ["featuresWheelV2", "solutionTabs"].includes(presentation.preset);
  const sectionBackground = ownsCompleteBackground ? "none" : presentation.background;
  const decorationBackground =
    magneticIntegrationsDecoration && sectionBackground === "none" ? "soft" : sectionBackground;
  const content = (
    <div
      className={`home-widget ${className}`}
      data-heading-underline={
        split ? (split.showHeadingUnderline ?? antigravityBackground) : undefined
      }
      data-swap-sides={split ? (split.swapSides ?? false) : undefined}
      data-media-position={presentation.mediaPosition}
      data-motion-sequence={homeHero ? "hero" : "staggered"}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {children}
    </div>
  );
  const section = (
    <SectionShell
      surface={widget.sectionBackground}
      maskMark={maskMark}
      artwork={
        stellarVisibilityBackground ? (
          <ChecklistArtwork
            intensity={presentation.intensity}
            layers={widget.sectionBackground?.decorations}
          />
        ) : undefined
      }
      alignment={presentation.alignment}
      background={sectionBackground}
      className={`home-section home-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={labelledBy}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width={width}
    >
      {widget.sectionBackground?.decorations ||
      ownsCompleteBackground ||
      stellarVisibilityBackground ? null : (
        <BackgroundDecoration
          interaction={magneticIntegrationsDecoration ? "magneticPointer" : "static"}
          preset={decorationBackground}
        />
      )}
      {!widget.sectionBackground?.decorations && antigravityBackground ? (
        <AntigravityBackground intensity={presentation.intensity} />
      ) : null}
      {presentation.preset === "storeDownload" &&
        presentation.motion !== "none" &&
        presentation.intensity > 0 &&
        !widget.sectionBackground?.decorations && <ScrollMask native mark={maskMark} />}
      <div className="section-shell__container">
        {presentation.motion === "none" ? (
          content
        ) : (
          <MotionBoundary
            id={widget.id}
            immediateEntrance={homeHero}
            intensity={presentation.intensity}
            paintHero={homeHero}
            replayOnScroll={!homeHero}
            sectionMotion={presentation.motion}
            stagedEntrance={homeHero}
          >
            {content}
          </MotionBoundary>
        )}
      </div>
    </SectionShell>
  );
  return presentation.preset === "storeDownload" &&
    presentation.motion !== "none" &&
    presentation.intensity > 0 ? (
    <div className="store-scroll-track">{section}</div>
  ) : (
    section
  );
}

export function WidgetHeading({
  level = 2,
  widget
}: Readonly<{ level?: 1 | 2 | 3 | 4 | 5 | 6; widget: PublicWidgetViewModel }>) {
  const title = contentText(widget, "title", "heading");
  const description = contentText(widget, "description", "subtitle", "summary");
  const accentText = contentText(widget, "accentText");
  const eyebrow = contentText(widget, "eyebrow", "kicker");
  const presentation = focusedPresentation(widget);
  if (!title) {
    if (!description && !eyebrow) return null;
    return (
      <header className="cms-section-heading">
        {eyebrow ? (
          <p className="cms-section-heading__eyebrow">
            <ManagedText
              intensity={presentation.intensity}
              sectionMotion={presentation.motion}
              text={eyebrow}
            />
          </p>
        ) : null}
        {description ? (
          <FormattedManagedText
            className="cms-section-heading__description"
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
            text={description}
          />
        ) : null}
      </header>
    );
  }
  return (
    <SectionHeading
      accentText={accentText}
      description={description}
      eyebrow={eyebrow}
      id={`${widget.id}-heading`}
      intensity={presentation.intensity}
      level={level}
      sectionMotion={presentation.motion}
      title={title}
    />
  );
}

function linkKind(href: string) {
  return href.startsWith("/") || href.startsWith("#")
    ? ("internal" as const)
    : ("external" as const);
}

export function isSafeActionHref(href: string) {
  return href.startsWith("/")
    ? Boolean(sanitizePublicInternalUrl(href))
    : Boolean(sanitizePublicHttpUrl(href));
}

export function ActionLink({
  ariaDescribedBy,
  buttonStyle,
  content,
  eventName = "public_cta_click",
  eventParams,
  href,
  includeLabelEventParam = true,
  label,
  newTab,
  variant = "primary"
}: Readonly<{
  ariaDescribedBy?: string;
  buttonStyle?: BlockButtonStyle;
  content?: ReactNode;
  eventName?: string;
  eventParams?: Record<string, string | number | boolean | undefined>;
  href: string;
  includeLabelEventParam?: boolean;
  label: string;
  newTab?: boolean;
  variant?: "primary" | "secondary" | "text";
}>) {
  if (!label || !href) return null;
  const kind = linkKind(href);
  const tracking = {
    eventName,
    ...(eventParams ? { eventParams } : includeLabelEventParam ? { eventParams: { label } } : {})
  };
  return (
    <CmsLink
      ariaDescribedBy={ariaDescribedBy}
      buttonStyle={buttonStyle}
      href={href}
      kind={kind}
      newTab={kind === "external" ? newTab : undefined}
      state="enabled"
      tracking={tracking}
      variant={variant}
    >
      {buttonStyle ? label : (content ?? label)}
    </CmsLink>
  );
}

type WidgetActionContext = Pick<WidgetBlockProps, "bootstrap" | "language" | "widget">;

function SlidingArrowActionContent({ label }: Readonly<{ label: string }>) {
  const displayLabel = label.replace(/\s*[←→]\s*$/u, "").trim() || label;
  return (
    <>
      <span className="cms-link__label">{displayLabel}</span>
      <span aria-hidden="true" className="cms-link__arrow-orbit">
        <span className="cms-link__arrow-track">
          <ArrowRight className="cms-link__arrow" size={28} strokeWidth={2} />
          <ArrowRight className="cms-link__arrow" size={28} strokeWidth={2} />
        </span>
      </span>
    </>
  );
}

export function resolveRepeatedItemDestination(
  { bootstrap, language }: Pick<WidgetBlockProps, "bootstrap" | "language">,
  item: JsonValue,
  family: "cta" | "action" = "cta"
) {
  const object = itemObject(item);
  return resolvePublicCtaDestination({
    defaultLanguage: bootstrap.defaultLanguage,
    externalLinkKey: configText(
      object,
      family === "cta" ? "externalLinkKey" : "actionExternalLinkKey"
    ),
    externalLinks: bootstrap.externalLinks,
    language,
    legacyNewTab: object.openInNewTab === true,
    link: configText(
      object,
      family === "cta" ? "link" : "actionLink",
      ...(family === "cta" ? ["url"] : [])
    ),
    pageId: configText(object, family === "cta" ? "ctaPageId" : "actionPageId"),
    routeCatalogue: bootstrap.routeCatalogue
  });
}

type ResolvedWidgetAction = {
  href: string;
  label: string;
  newTab: boolean;
};

export function resolveExternalDestination(
  bootstrap: WidgetBlockProps["bootstrap"],
  language: SupportedLanguage,
  key: string
) {
  if (!key) return null;
  const destination = resolvePublicCtaDestination({
    defaultLanguage: bootstrap.defaultLanguage,
    externalLinkKey: key,
    externalLinks: bootstrap.externalLinks,
    language,
    routeCatalogue: bootstrap.routeCatalogue
  });
  return destination?.kind === "external"
    ? { href: destination.href, newTab: destination.newTab }
    : null;
}

export function resolvedWidgetAction(
  { bootstrap, language, widget }: WidgetActionContext,
  position: "primary" | "secondary"
): ResolvedWidgetAction | null {
  const primary = position === "primary";
  if (
    widget.key === "cta_banner" &&
    widget.presentation.dispatch === "home" &&
    widget.config[primary ? "showPrimaryButton" : "showSecondaryButton"] === false
  ) {
    return null;
  }
  const label = primary
    ? contentText(widget, "primaryCtaLabel", "buttonLabel", "ctaLabel")
    : contentText(widget, "secondaryCtaLabel");
  if (!label) return null;

  const destination = resolvePublicCtaDestination({
    defaultLanguage: bootstrap.defaultLanguage,
    externalLinkKey: primary
      ? configText(widget.config, "primaryCtaExternalLinkKey", "externalLinkKey")
      : configText(widget.config, "secondaryCtaExternalLinkKey"),
    externalLinks: bootstrap.externalLinks,
    language,
    link: primary
      ? configText(widget.config, "primaryCtaLink", "link", "url")
      : configText(widget.config, "secondaryCtaLink"),
    pageId: primary
      ? configText(widget.config, "primaryCtaPageId")
      : configText(widget.config, "secondaryCtaPageId"),
    routeCatalogue: bootstrap.routeCatalogue
  });
  return destination ? { href: destination.href, label, newTab: destination.newTab } : null;
}

export function WidgetActions(
  context: Readonly<
    WidgetActionContext & {
      presentation?: "default" | "slideArrow";
      secondaryAction?: ReactNode;
      showUnavailable?: boolean;
    }
  >
) {
  const primary = resolvedWidgetAction(context, "primary");
  const secondary = resolvedWidgetAction(context, "secondary");
  const primaryLabel = contentText(context.widget, "primaryCtaLabel", "buttonLabel", "ctaLabel");
  const secondaryLabel = contentText(context.widget, "secondaryCtaLabel");
  const unavailablePrimary = context.showUnavailable && !primary && primaryLabel;
  const unavailableSecondary = context.showUnavailable && !secondary && secondaryLabel;
  const primaryStyle = blockButtonStyle(context.widget.config, "primary");
  const secondaryStyle = blockButtonStyle(context.widget.config, "secondary");
  const slideArrow = context.presentation === "slideArrow" && !primaryStyle;
  const primaryContent = slideArrow ? (
    <SlidingArrowActionContent label={primaryLabel} />
  ) : undefined;
  if (
    !primary &&
    !secondary &&
    !unavailablePrimary &&
    !unavailableSecondary &&
    !context.secondaryAction
  ) {
    return null;
  }
  return (
    <div
      className={`home-widget__actions${slideArrow ? " home-widget__actions--slide-arrow" : ""}`}
    >
      {primary ? (
        <ActionLink {...primary} buttonStyle={primaryStyle} content={primaryContent} />
      ) : null}
      {unavailablePrimary ? (
        <CmsLink buttonStyle={primaryStyle} state="disabled" variant="primary">
          {primaryContent ?? primaryLabel}
        </CmsLink>
      ) : null}
      {context.secondaryAction ??
        (secondary ? (
          <ActionLink {...secondary} buttonStyle={secondaryStyle} variant="secondary" />
        ) : null)}
      {!context.secondaryAction && unavailableSecondary ? (
        <CmsLink buttonStyle={secondaryStyle} state="disabled" variant="secondary">
          {secondaryLabel}
        </CmsLink>
      ) : null}
    </div>
  );
}

export function hasSafeWidgetAction(context: WidgetActionContext) {
  return Boolean(
    resolvedWidgetAction(context, "primary") || resolvedWidgetAction(context, "secondary")
  );
}

export function WidgetMedia({
  fallbackAlt,
  decorative = false,
  mediaById,
  mediaId,
  preserveDecorativeSpace = false,
  priority = false,
  resilient = false,
  required = false,
  language,
  sizes = "(max-width: 839px) 100vw, 50vw",
  wrapperClassName
}: Readonly<{
  fallbackAlt?: string;
  decorative?: boolean;
  language: SupportedLanguage;
  mediaById: ReadonlyMap<string, PublicMedia>;
  mediaId?: string;
  preserveDecorativeSpace?: boolean;
  priority?: boolean;
  resilient?: boolean;
  required?: boolean;
  sizes?: string;
  wrapperClassName?: string;
}>) {
  const media = selectPublicMedia(mediaById, {
    fallbackAlt,
    fallbackSize: { height: 900, width: 1600 },
    language,
    mediaId,
    required,
    usage: decorative ? "decorative" : "meaningful"
  });
  if (!media) return null;
  const rendered = resilient ? (
    <ResilientCmsMedia
      media={media}
      preserveDecorativeSpace={preserveDecorativeSpace}
      priority={priority}
      sizes={sizes}
    />
  ) : (
    <CmsMedia media={media} priority={priority} sizes={sizes} />
  );
  return wrapperClassName ? <div className={wrapperClassName}>{rendered}</div> : rendered;
}

export function hasRenderableWidgetMedia({
  fallbackAlt,
  language,
  mediaById,
  mediaId
}: Readonly<{
  fallbackAlt?: string;
  language: SupportedLanguage;
  mediaById: ReadonlyMap<string, PublicMedia>;
  mediaId?: string;
}>) {
  return Boolean(
    selectPublicMedia(mediaById, {
      fallbackAlt,
      fallbackSize: { height: 900, width: 1600 },
      language,
      mediaId,
      required: false,
      usage: "meaningful"
    })
  );
}

function externalLinkVisible(link: PublicExternalLink, language: SupportedLanguage) {
  return language === "ar" ? link.visibleInAr !== false : link.visibleInEn !== false;
}

export function selectedExternalLinks(
  props: Pick<WidgetBlockProps, "bootstrap" | "language" | "widget">
) {
  const requestedKeys = [
    configText(props.widget.config, "googlePlayExternalLinkKey"),
    configText(props.widget.config, "appStoreExternalLinkKey"),
    configText(props.widget.config, "externalLinkKey")
  ].filter(Boolean);
  if (requestedKeys.length === 0) return [];

  return [...new Set(requestedKeys)]
    .flatMap((key, requestedIndex) => {
      const link = props.bootstrap.externalLinks.find(
        (candidate) =>
          candidate.key === key &&
          externalLinkVisible(candidate, props.language) &&
          Boolean(sanitizePublicHttpUrl(candidate.url))
      );
      if (!link) return [];
      const label = localizedString(props.language, { ar: link.labelAr, en: link.labelEn });
      return label ? [{ label, link, requestedIndex }] : [];
    })
    .sort(
      (left, right) =>
        (left.link.ordering ?? left.requestedIndex) - (right.link.ordering ?? right.requestedIndex)
    )
    .map(({ label, link }) => ({ label, link }));
}

export function ExternalLinkActions({
  bootstrap,
  language,
  widget
}: Pick<WidgetBlockProps, "bootstrap" | "language" | "widget">) {
  const links = selectedExternalLinks({ bootstrap, language, widget });
  if (links.length === 0) return null;
  return (
    <div className="home-widget__actions home-widget__store-actions">
      {links.map(({ label, link }) => (
        <ActionLink
          eventName={
            link.key === "google_play"
              ? "google_play_click"
              : link.key === "app_store"
                ? "app_store_click"
                : "external_link_click"
          }
          eventParams={{ key: link.key }}
          href={link.url ?? ""}
          key={link.id}
          label={label}
          newTab={link.openInNewTab === true}
          variant="secondary"
        />
      ))}
    </div>
  );
}
