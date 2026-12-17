import type { PublicFeatureDetailHeroContent } from "@taskedin/shared-types-validation";
import { ArrowDown, ChevronRight } from "lucide-react";

import { asObject, languageDirection, pagePath, pageTitle } from "../../lib/i18n";
import { FeatureIcon } from "../ui/feature-icon";
import { SectionHeading } from "../ui/section-heading";
import { WidgetActions, WidgetMedia } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureDetailHero({
  content,
  mediaId,
  ...props
}: Readonly<WidgetBlockProps & { content: PublicFeatureDetailHeroContent; mediaId?: string }>) {
  const { bootstrap, language, mediaById, page, widget } = props;
  const parent = page.parent;
  const parentTitle = parent ? pageTitle(parent, language) : "";
  const currentTitle = pageTitle(page, language);
  const layout = widget.config.featureDetailLayout;
  const hero = mediaId ? mediaById.get(mediaId) : undefined;
  const feature = props.collections.features.find((item) => item.pageId === page.id);
  const wide = hero?.width && hero.height && hero.width > 2 * hero.height;
  const art = wide && feature?.imageMediaId !== mediaId ? feature?.imageMediaId : undefined;
  const tour =
    layout === "v1"
      ? page.widgets?.find(
          (candidate) =>
            (!candidate.status || candidate.status === "ACTIVE") &&
            asObject(asObject(candidate.config).presentation).preset === "featureDetailMedia"
        )
      : undefined;

  return (
    <div className="feature-detail-hero__layout">
      <div className="feature-detail-hero__copy">
        {parent && parentTitle && currentTitle ? (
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
        {tour ? (
          <a
            className="feature-detail-hero__tour-link cms-link cms-link--text"
            href={`#${tour.id}-heading`}
          >
            {language === "ar" ? "شاهد الميزة عمليًا" : "See the feature in action"}
            <ArrowDown aria-hidden size={17} />
          </a>
        ) : null}
        <ul className="feature-detail-trust-list" role="list">
          {content.trustItems.map((item) => (
            <li key={item.id}>
              <FeatureIcon aria-hidden iconKey={item.iconKey} size={18} strokeWidth={1.8} />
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
            mediaId={mediaId}
            priority
            resilient
            sizes="(max-width: 839px) 100vw, 48vw"
            wrapperClassName="feature-detail-hero__visual"
          />
          {art ? (
            <WidgetMedia
              decorative
              language={language}
              mediaById={mediaById}
              mediaId={art}
              sizes="(max-width: 839px) 44vw, 24vw"
              wrapperClassName="feature-detail-hero__preview"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
