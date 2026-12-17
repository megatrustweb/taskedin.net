import { BarChart3, Building2, FileCheck2, ListChecks, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";
import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";

import { localizedString } from "../../lib/i18n";
import { resolvePublicMediaUrl, selectPublicMedia } from "../../lib/public-media";
import type { PublicOnboardingTutorial } from "../../lib/types";
import {
  type OnboardingCategoryViewModel,
  type OnboardingTutorialViewModel
} from "../interaction/onboarding-library.client";
import { OnboardingLibraryIsland } from "../interaction/onboarding-library-island.client";
import { MotionBoundary } from "../interaction/motion-boundary";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { SectionHeading } from "../ui/section-heading";
import { LocalizedNumber } from "../ui/localized-number";
import { SectionShell } from "../ui/section-shell";
import {
  configText,
  contentItems,
  contentText,
  itemText,
  WidgetActions,
  WidgetMedia
} from "./home-widget-helpers";
import type {
  OnboardingCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

function onboardingPresentation(
  widget: PublicWidgetViewModel
): OnboardingCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "onboarding") {
    throw new Error(`Onboarding renderer received non-Onboarding widget ${widget.key}`);
  }
  return widget.presentation.value;
}

function OnboardingWidgetFrame({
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
  const presentation = onboardingPresentation(widget);
  const defaults = blockBackgroundDefault(
    `onboarding.${presentation.widgetKey}.${presentation.preset}`,
    presentation.background
  );
  const surface = { decorations: defaults.decorations, ...widget.sectionBackground };
  const content = (
    <div
      className={`onboarding-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={surface}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`onboarding-section onboarding-section--${presentation.widgetKey}--${presentation.preset}`}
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
            immediateEntrance={presentation.preset === "onboardingHero"}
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

function OnboardingHero(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = onboardingPresentation(widget);
  const mediaId = configText(widget.config, "backgroundMediaId", "mediaId");
  if (!mediaId) {
    preload("/backgrounds/onboarding-guide.svg", { as: "image", fetchPriority: "high" });
  }
  return (
    <OnboardingWidgetFrame
      className="onboarding-hero"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="onboarding-hero__copy">
        <SectionHeading
          description={contentText(widget, "description")}
          eyebrow={contentText(widget, "eyebrow")}
          id={`${widget.id}-heading`}
          intensity={presentation.intensity}
          level={1}
          sectionMotion={presentation.motion}
          title={title}
        />
        <WidgetActions {...props} showUnavailable />
      </div>
      <div className="onboarding-hero__visual">
        {mediaId ? (
          <WidgetMedia
            fallbackAlt={title}
            language={language}
            mediaById={mediaById}
            mediaId={mediaId}
            priority
            sizes="(max-width: 839px) 100vw, 50vw"
          />
        ) : (
          <div aria-hidden="true" className="onboarding-hero-placeholder" />
        )}
      </div>
    </OnboardingWidgetFrame>
  );
}

const learningIcons = [Building2, ListChecks, UsersRound, FileCheck2, BarChart3] as const;

function OnboardingLearningPath({ widget, language }: Readonly<WidgetBlockProps>) {
  const title = contentText(widget, "title");
  const steps = contentItems(widget, "cards", "cards_grid").filter(
    (step) => itemText(step, "title") || itemText(step, "description")
  );
  if (!title && !steps.length) return null;
  const presentation = onboardingPresentation(widget);
  return (
    <OnboardingWidgetFrame
      className="onboarding-learning-path"
      headingId={title ? `${widget.id}-heading` : undefined}
      widget={widget}
    >
      {title ? (
        <SectionHeading
          description={contentText(widget, "description")}
          id={`${widget.id}-heading`}
          intensity={presentation.intensity}
          sectionMotion={presentation.motion}
          title={title}
        />
      ) : null}
      {steps.length ? (
        <ol className="onboarding-learning-path__steps">
          {steps.map((step, index) => {
            const Icon = learningIcons[index % learningIcons.length]!;
            return (
              <li key={itemText(step, "id") || `${widget.id}-step-${index}`}>
                <span className="onboarding-learning-path__number">
                  <LocalizedNumber language={language} value={index + 1} />
                </span>
                <span className="onboarding-learning-path__icon">
                  <Icon aria-hidden size={28} strokeWidth={1.8} />
                </span>
                <h3>{itemText(step, "title")}</h3>
                <FormattedManagedText text={itemText(step, "description")} />
              </li>
            );
          })}
        </ol>
      ) : null}
    </OnboardingWidgetFrame>
  );
}

function tutorialModel(
  tutorial: PublicOnboardingTutorial,
  props: Pick<WidgetBlockProps, "language" | "mediaById" | "widget">
): OnboardingTutorialViewModel | null {
  const { language, mediaById, widget } = props;
  const title = localizedString(language, { ar: tutorial.titleAr, en: tutorial.titleEn });
  if (!title) return null;
  const category = tutorial.category
    ? {
        id: tutorial.category.id,
        key: tutorial.category.key,
        label: localizedString(language, {
          ar: tutorial.category.nameAr,
          en: tutorial.category.nameEn
        })
      }
    : null;
  const uploadedMedia = tutorial.uploadedMediaId
    ? mediaById.get(tutorial.uploadedMediaId)
    : undefined;
  const href =
    sanitizePublicHttpUrl(tutorial.videoSourceUrl) ?? resolvePublicMediaUrl(uploadedMedia?.url);
  return {
    actionLabel:
      localizedString(language, {
        ar: tutorial.ctaLabelAr,
        en: tutorial.ctaLabelEn
      }) || contentText(widget, "watchLabel"),
    buttonStyle: blockButtonStyle(widget.config, tutorial.isFeatured ? "featured" : "cards"),
    category,
    description: localizedString(language, {
      ar: tutorial.descriptionAr,
      en: tutorial.descriptionEn
    }),
    durationSeconds: tutorial.durationSeconds,
    href,
    id: tutorial.id,
    thumbnail: selectPublicMedia(mediaById, {
      fallbackAlt: title,
      fallbackSize: { height: 216, width: 384 },
      language,
      mediaId: tutorial.thumbnailMediaId,
      required: false,
      usage: "meaningful"
    }),
    title
  };
}

function OnboardingTutorialLibrary(props: Readonly<WidgetBlockProps>) {
  const { collections, language, widget } = props;
  const tutorialModels = collections.onboarding.items
    .map((tutorial) => ({ tutorial, model: tutorialModel(tutorial, props) }))
    .filter(
      (
        entry
      ): entry is { tutorial: PublicOnboardingTutorial; model: OnboardingTutorialViewModel } =>
        Boolean(entry.model)
    );
  const featured = tutorialModels.find((entry) => entry.tutorial.isFeatured)?.model ?? null;
  const tutorials = tutorialModels
    .filter((entry) => !entry.tutorial.isFeatured)
    .map((entry) => entry.model);
  const categories: OnboardingCategoryViewModel[] = collections.onboarding.categories.map(
    (category) => ({
      id: category.id,
      key: category.key,
      label: localizedString(language, { ar: category.nameAr, en: category.nameEn })
    })
  );
  const labels = {
    all: contentText(widget, "allLabel") || (language === "ar" ? "الكل" : "All"),
    count: contentText(widget, "countLabel") || (language === "ar" ? "دروس" : "tutorials"),
    emptyCollection:
      contentText(widget, "emptyCollectionLabel") ||
      (language === "ar" ? "لا توجد دروس منشورة بعد." : "No tutorials have been published yet."),
    featured:
      contentText(widget, "featuredLabel") ||
      (language === "ar" ? "درس مميز" : "Featured Tutorial"),
    noResults:
      contentText(widget, "noResultsLabel") ||
      (language === "ar" ? "لا توجد نتائج مطابقة." : "No tutorials match these filters."),
    search:
      contentText(widget, "searchLabel") ||
      (language === "ar" ? "ابحث في الدروس" : "Search tutorials"),
    tutorialsTitle:
      contentText(widget, "tutorialsTitle") || (language === "ar" ? "كل الدروس" : "All Tutorials"),
    unavailable:
      contentText(widget, "unavailableVideoLabel") ||
      (language === "ar" ? "الفيديو قريبًا" : "Video coming soon")
  };
  return (
    <OnboardingWidgetFrame
      className="onboarding-tutorial-library"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <span id="onboarding-tutorials" tabIndex={-1} />
      <OnboardingLibraryIsland
        categories={categories}
        featured={featured}
        headingId={`${widget.id}-heading`}
        labels={labels}
        language={language}
        searchEnabled={widget.config.searchEnabled !== false}
        tutorials={tutorials}
      />
    </OnboardingWidgetFrame>
  );
}

function OnboardingCta(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = onboardingPresentation(widget);
  return (
    <OnboardingWidgetFrame
      className="onboarding-cta"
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
      <WidgetActions {...props} showUnavailable />
    </OnboardingWidgetFrame>
  );
}

export function OnboardingWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: OnboardingCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "onboardingHero":
      return <OnboardingHero {...props} />;
    case "onboardingLearningPath":
      return <OnboardingLearningPath {...props} />;
    case "onboardingLibrary":
      return <OnboardingTutorialLibrary {...props} />;
    case "onboardingCta":
      return <OnboardingCta {...props} />;
    default:
      return null;
  }
}
