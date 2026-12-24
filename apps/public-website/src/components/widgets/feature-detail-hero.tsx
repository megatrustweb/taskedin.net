import type { PublicFeatureDetailHeroContent } from "@taskedin/shared-types-validation";
import { ArrowDown, ChevronRight } from "lucide-react";

import { asObject, languageDirection, pagePath, pageTitle } from "../../lib/i18n";
import { PointerGlowGrid } from "../interaction/pointer-glow-grid.client";
import { resolvePublicCtaDestination } from "../../lib/public-cta";
import type { FeatureDetailSettingsByPreset } from "./feature-detail-content";
import { FeatureIcon } from "../ui/feature-icon";
import { SectionHeading } from "../ui/section-heading";
import { hasRenderableWidgetMedia, WidgetActions, WidgetMedia } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureDetailHero({
  content,
  settings,
  ...props
}: Readonly<
  WidgetBlockProps & {
    content: PublicFeatureDetailHeroContent;
    settings: FeatureDetailSettingsByPreset["featureDetailHero"];
  }
>) {
  const { bootstrap, language, mediaById, page, widget } = props;
  const {
    mediaId,
    showBreadcrumb = true,
    showTour = widget.config.featureDetailLayout === "v1",
    tourDestination
  } = settings;
  const parent = page.parent;
  const parentTitle = parent ? pageTitle(parent, language) : "";
  const currentTitle = pageTitle(page, language);
  const layout = widget.config.featureDetailLayout;
  const feature = props.collections.features.find((item) => item.pageId === page.id);
  const source = hasRenderableWidgetMedia({
    mediaId,
    language,
    mediaById,
    fallbackAlt: currentTitle
  })
    ? mediaId
    : (feature?.imageMediaId ?? undefined);
  const hero = source ? mediaById.get(source) : undefined;
  const wide = hero?.width && hero.height && hero.width > 2 * hero.height;
  const tour = showTour
    ? page.widgets?.find(
        (candidate) =>
          (!candidate.status || candidate.status === "ACTIVE") &&
          asObject(asObject(candidate.config).presentation).preset === "featureDetailMedia"
      )
    : undefined;

  const destination = tourDestination
    ? resolvePublicCtaDestination({
        ...tourDestination,
        language,
        defaultLanguage: bootstrap.defaultLanguage,
        externalLinks: bootstrap.externalLinks,
        routeCatalogue: bootstrap.routeCatalogue
      })
    : tour
      ? { href: `#${tour.id}-heading`, kind: "internal" as const, newTab: false }
      : null;

  return (
    <PointerGlowGrid selector=":scope" className="feature-detail-hero__layout">
      <div className="feature-detail-hero__copy">
        {showBreadcrumb && parent && parentTitle && currentTitle ? (
          <nav
            aria-label={language === "ar" ? "مسار التنقل" : "Breadcrumb"}
            className="feature-detail-breadcrumb"
            dir={languageDirection(language)}
          >
            <a href={pagePath(parent, language, bootstrap.defaultLanguage)}>{parentTitle}</a>
            <ChevronRight aria-hidden className="feature-detail-directional-icon" size={15} />
            <span aria-current="page">{currentTitle}</span>
          </nav>
        ) : null}
        <SectionHeading
          description={content.description}
          eyebrow={content.eyebrow}
          id={`${widget.id}-heading`}
          level={1}
          title={content.title}
        />
        <WidgetActions {...props} />
        {showTour && destination ? (
          <a
            className="feature-detail-hero__tour-link cms-link cms-link--text"
            href={destination.href}
            target={destination.newTab ? "_blank" : undefined}
            rel={destination.newTab ? "noopener noreferrer" : undefined}
          >
            {content.tourLabel ||
              (language === "ar" ? "شاهد الميزة عمليًا" : "See the feature in action")}
            <ArrowDown aria-hidden size={17} />
          </a>
        ) : null}
        <ul className="feature-detail-trust-list" role="list">
          {content.trustItems.map((item) => (
            <li key={item.id}>
              <FeatureIcon
                aria-hidden
                iconKey={item.iconKey}
                style={{ color: item.iconColor }}
                size={18}
                strokeWidth={1.8}
              />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
      {hero && layout !== "v3" ? (
        <div className="feature-detail-hero__media" data-wide={Boolean(wide)}>
          <WidgetMedia
            fallbackAlt={currentTitle}
            language={language}
            mediaById={mediaById}
            mediaId={source}
            priority
            resilient
            sizes={
              wide
                ? "(max-width: 839px) min(88vw, 460px), 48vw"
                : "(max-width: 839px) min(80vw, 290px), min(48vw, 450px)"
            }
            wrapperClassName="feature-detail-hero__visual"
          />
        </div>
      ) : null}
    </PointerGlowGrid>
  );
}
