import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import { ArrowRight, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { localizedInternalPath, localizedString, pagePath } from "../../lib/i18n";
import { featureCardTitle } from "../../lib/feature-card";
import { selectPublicMedia } from "../../lib/public-media";
import { buildPublicWidgetViewModel } from "../../lib/widget-view-model";
import { PointerGlowGrid } from "../interaction/pointer-glow-grid.client";
import { MotionBoundary } from "../interaction/motion-boundary";
import {
  type FeatureFilterCategory,
  type FeatureFilterItem
} from "../interaction/feature-filter.client";
import { FeatureFilterIsland } from "../interaction/feature-filter-island.client";
import { ActionBanner } from "./action-banner";
import { SectionHeading } from "../ui/section-heading";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { SectionShell } from "../ui/section-shell";
import { CmsMedia } from "../ui/cms-media";
import { withButtonStyle } from "../ui/cms-link";
import { configText, contentText, WidgetActions } from "./home-widget-helpers";
import type {
  FeaturesCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

function featuresPresentation(
  widget: PublicWidgetViewModel
): FeaturesCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "features") {
    throw new Error(`Features renderer received non-Features widget ${widget.key}`);
  }
  return widget.presentation.value;
}

function FeaturesWidgetFrame({
  children,
  className,
  headingId,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = featuresPresentation(widget);
  const surface =
    presentation.preset === "featuresIndexHero"
      ? {
          decorations: blockBackgroundDefault("features_index.inner_hero.featuresIndexHero")
            .decorations,
          ...widget.sectionBackground
        }
      : widget.sectionBackground;
  const hero =
    presentation.preset === "featuresIndexHero" &&
    presentation.motion !== "none" &&
    presentation.intensity > 0;
  const content = (
    <div
      className={`features-index-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {hero ? (
        <PointerGlowGrid className="features-index-hero__stage" selector=":scope">
          {children}
        </PointerGlowGrid>
      ) : (
        children
      )}
    </div>
  );

  return (
    <SectionShell
      surface={surface}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`features-index-section features-index-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={headingId}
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
            immediateEntrance={presentation.preset === "featuresIndexHero"}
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

function FeaturesHero(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, page, widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = featuresPresentation(widget);
  const media = selectPublicMedia(mediaById, {
    language,
    mediaId: configText(widget.config, "mediaId"),
    required: false,
    usage: "decorative"
  });
  const directory = page.widgets?.find((candidate) => {
    if (candidate.widgetDefinition?.key !== "feature_listing") return false;
    if (candidate.status && candidate.status !== "ACTIVE") return false;
    const view = buildPublicWidgetViewModel(candidate, language);
    return (
      view?.presentation.dispatch === "features" &&
      view.presentation.value.preset === "featuresIndexGrid"
    );
  });
  const exploreLabel =
    contentText(widget, "exploreLabel") ||
    (language === "ar" ? "استكشف المميزات" : "Explore features");
  return (
    <FeaturesWidgetFrame
      className={`features-index-hero${media ? " features-index-hero--split" : ""}`}
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="features-index-hero__copy">
        {widget.config.showBreadcrumbs !== false && (
          <nav
            className="features-index-hero__breadcrumb"
            aria-label={language === "ar" ? "مسار التنقل" : "Breadcrumb"}
          >
            <a href={localizedInternalPath("/", language, props.bootstrap.defaultLanguage)}>
              {language === "ar" ? "الرئيسية" : "Home"}
            </a>
            <ChevronRight aria-hidden size={15} />
            <span aria-current="page">
              {(language === "ar" ? page.titleAr : page.titleEn) ||
                (language === "ar" ? "المميزات" : "Features")}
            </span>
          </nav>
        )}
        <SectionHeading
          description={contentText(widget, "description")}
          eyebrow={contentText(widget, "eyebrow")}
          id={`${widget.id}-heading`}
          intensity={presentation.intensity}
          level={1}
          sectionMotion={presentation.motion}
          title={title}
        />
        <WidgetActions
          {...props}
          secondaryAction={
            directory ? (
              <a
                className={withButtonStyle(
                  "cms-link cms-link--text",
                  blockButtonStyle(widget.config, "secondary")
                )}
                href={`#${directory.id}-heading`}
              >
                {exploreLabel}
                <ArrowRight aria-hidden className="features-card__arrow" size={18} />
              </a>
            ) : undefined
          }
          showUnavailable
        />
      </div>
      {media ? (
        <div className="features-index-hero__preview">
          <CmsMedia
            media={media}
            priority
            sizes="(max-width: 839px) 94vw, (min-width: 1500px) 720px, 48vw"
          />
        </div>
      ) : null}
    </FeaturesWidgetFrame>
  );
}

function configuredCategoryIds(widget: PublicWidgetViewModel) {
  const value = widget.config.filterCategoryIds;
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
}

function FeaturesListing(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, mediaById, widget } = props;
  // A blank heading in one locale must not inherit the other locale's copy.
  const heading = configText(widget.content, "title");
  const description = configText(widget.content, "description");
  const display = {
    showCardIcon: widget.config.showCardIcon !== false,
    showCardTitle: widget.config.showCardTitle !== false,
    showCardCategory: widget.config.showCardCategory !== false,
    showCardDescription: widget.config.showCardDescription !== false,
    showCardImage: widget.config.showCardImage !== false,
    showCardButton: widget.config.showCardButton !== false
  };
  const sharedActionLabel = contentText(widget, "learnMoreLabel");
  const indexFeatures = collections.features.filter((feature) => feature.showOnIndex);
  const configuredIds = configuredCategoryIds(widget);
  const categoriesById = new Map(
    collections.featureCategories.map((category) => [category.id, category])
  );
  const filterCategories = (
    configuredIds.length
      ? configuredIds.flatMap((id) => {
          const category = categoriesById.get(id);
          return category ? [category] : [];
        })
      : collections.featureCategories
  ).filter((category) => indexFeatures.some((feature) => feature.category?.id === category.id));
  // An explicit card link can target a category outside the usual filter chips.
  const requested = categoriesById.get(collections.selectedFeatureCategoryId ?? "");
  if (requested && !filterCategories.includes(requested)) filterCategories.push(requested);
  const categories: FeatureFilterCategory[] = filterCategories.map((category) => ({
    id: category.id,
    label: localizedString(language, { ar: category.nameAr, en: category.nameEn })
  }));
  // Keep editorial order within a category. Unlisted categories still have
  // cards in All and follow the visible chips in catalogue order.
  const rank = new Map<string, number>();
  for (const { id } of [...filterCategories, ...collections.featureCategories]) {
    if (!rank.has(id)) rank.set(id, rank.size);
  }
  const priority = (id?: string) => (id ? (rank.get(id) ?? rank.size) : rank.size);
  indexFeatures.sort((a, b) => priority(a.category?.id) - priority(b.category?.id));
  const items: FeatureFilterItem[] = indexFeatures.flatMap((feature) => {
    const title = featureCardTitle(feature, language);
    const summary = localizedString(language, { ar: feature.summaryAr, en: feature.summaryEn });
    const categoryLabel = localizedString(language, {
      ar: feature.category?.nameAr,
      en: feature.category?.nameEn
    });
    if (!title) return [];
    const actionLabel =
      localizedString(language, {
        ar: feature.ctaLabelAr,
        en: feature.ctaLabelEn
      }) || sharedActionLabel;
    const image = display.showCardImage
      ? selectPublicMedia(mediaById, {
          mediaId: feature.imageMediaId ?? undefined,
          language,
          required: false,
          usage: "meaningful",
          fallbackAlt: title
        })
      : null;
    // Never leave a blank, clickable tile when the selected fields have no data.
    if (
      !display.showCardTitle &&
      !display.showCardIcon &&
      !image &&
      !(display.showCardDescription && summary) &&
      !(display.showCardCategory && categoryLabel) &&
      !(display.showCardButton && actionLabel)
    )
      return [];
    return [
      {
        buttonStyle: blockButtonStyle(widget.config, "cards"),
        actionLabel,
        categoryId: feature.category?.id ?? "",
        categoryLabel,
        href: pagePath(feature.page, language, bootstrap.defaultLanguage),
        iconKey: feature.iconKey,
        icon: !display.showCardIcon
          ? null
          : selectPublicMedia(mediaById, {
              mediaId: feature.iconMediaId ?? undefined,
              language,
              required: false,
              usage: "decorative"
            }),
        image,
        id: feature.id,
        summary,
        title
      }
    ];
  });

  return (
    <FeaturesWidgetFrame
      className="features-index-listing"
      headingId={heading ? `${widget.id}-directory-title` : undefined}
      widget={widget}
    >
      <div className="features-index-listing__intro" id={`${widget.id}-heading`} tabIndex={-1}>
        {heading ? (
          <SectionHeading
            id={`${widget.id}-directory-title`}
            description={description}
            title={heading}
          />
        ) : description ? (
          <FormattedManagedText className="cms-section-heading__description" text={description} />
        ) : null}
      </div>
      <FeatureFilterIsland
        display={display}
        hasHeading={!!heading}
        allLabel={contentText(widget, "allLabel") || (language === "ar" ? "الكل" : "All")}
        key={collections.selectedFeatureCategoryId ?? "all"}
        initialCategoryId={collections.selectedFeatureCategoryId}
        categories={categories}
        direction={language === "ar" ? "rtl" : "ltr"}
        emptyLabel={
          contentText(widget, "emptyStateLabel") ||
          (language === "ar"
            ? "لا توجد ميزات منشورة في هذا التصنيف."
            : "No published features in this category.")
        }
        filterLabel={
          contentText(widget, "filterLabel") || (language === "ar" ? "الميزات:" : "Features:")
        }
        id={widget.id}
        items={items}
        language={language}
        searchLabel={contentText(widget, "searchLabel")}
      />
    </FeaturesWidgetFrame>
  );
}

function FeaturesCta(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = featuresPresentation(widget);
  return (
    <FeaturesWidgetFrame
      className="features-index-cta"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <SectionHeading
        description={contentText(widget, "description")}
        id={`${widget.id}-heading`}
        intensity={presentation.intensity}
        sectionMotion={presentation.motion}
        title={title}
      />
      <ActionBanner {...props} />
    </FeaturesWidgetFrame>
  );
}

export function FeaturesIndexWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: FeaturesCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "featuresIndexHero":
      return <FeaturesHero {...props} />;
    case "featuresIndexGrid":
      return <FeaturesListing {...props} />;
    case "featuresIndex":
      return <FeaturesCta {...props} />;
    default:
      return null;
  }
}
