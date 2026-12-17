import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import {
  ChartNoAxesCombined,
  ListChecks,
  Video,
  MessageCircleQuestionMark,
  MessageCircleMore,
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  Play,
  Tag
} from "lucide-react";
import type { ComponentType } from "react";
import { sanitizePublicInternalUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

import { localizedString } from "../../lib/i18n";
import { sanitizeHtml } from "../../lib/rich-text";
import type { PublicFaqItem } from "../../lib/types";
import {
  FaqDirectory,
  type FaqDirectoryCategoryViewModel,
  type FaqDirectoryItemViewModel,
  type FaqDirectoryLabels
} from "../interaction/faq-directory.client";
import { FaqsWidgetFrame, FaqsHeading } from "./faqs-layout";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import {
  ActionLink,
  configNumber,
  contentItems,
  contentText,
  itemText,
  resolveExternalDestination,
  resolveRepeatedItemDestination,
  WidgetActions
} from "./home-widget-helpers";
import type { FaqsCapablePublicWidgetPresentation, WidgetBlockProps } from "./widget-types";

function FaqsHero(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const rows = [
    contentText(widget, "visualRowOne"),
    contentText(widget, "visualRowTwo"),
    contentText(widget, "visualRowThree")
  ].filter(Boolean);
  return (
    <FaqsWidgetFrame className="faqs-hero" headingId={`${widget.id}-heading`} widget={widget}>
      <div className="faqs-hero__copy">
        <FaqsHeading level={1} widget={widget} />
        <WidgetActions {...props} />
      </div>
      <div className="faqs-hero-art" aria-hidden="true">
        <div className="faqs-hero-dashboard">
          <div className="faqs-hero-dashboard__topbar">
            <span className="faqs-hero-dashboard__brand">
              <LayoutDashboard size={18} /> {contentText(widget, "visualTitle")}
            </span>
            <span className="faqs-hero-dashboard__status">
              <span />
              {contentText(widget, "visualStatus")}
            </span>
          </div>
          <div className="faqs-hero-dashboard__content">
            {rows.map((row, index) => {
              const Icon = [ListChecks, Video, ChartNoAxesCombined][index] ?? ListChecks;
              return (
                <div className="faqs-hero-dashboard__row" key={index}>
                  <span>
                    <Icon size={21} />
                  </span>
                  <strong>{row}</strong>
                  <i>
                    <b />
                    <b />
                    <b />
                    <b />
                    <b />
                  </i>
                </div>
              );
            })}
          </div>
        </div>
        <span className="faqs-hero-art__question">
          <MessageCircleQuestionMark />
        </span>
        <span className="faqs-hero-art__answer">
          <MessageCircleMore />
        </span>
      </div>
    </FaqsWidgetFrame>
  );
}

function relatedPagePath(
  faq: PublicFaqItem,
  language: WidgetBlockProps["language"],
  defaultLanguage: WidgetBlockProps["bootstrap"]["defaultLanguage"]
) {
  if (faq.relatedAction?.kind !== "internal") return null;
  const page = faq.relatedAction.page;
  const segments = [page.parent, page]
    .filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate))
    .map((candidate) => (language === "ar" ? candidate.slugAr : candidate.slugEn).trim())
    .filter((slug) => slug && slug !== "home" && slug !== "الرئيسية")
    .map(encodeURIComponent);
  const prefix = language === defaultLanguage ? [] : [language];
  return sanitizePublicInternalUrl(`/${[...prefix, ...segments].join("/")}`);
}

function faqItemModel(faq: PublicFaqItem, props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language } = props;
  const label = faq.relatedAction
    ? localizedString(language, {
        ar: faq.relatedAction.labelAr,
        en: faq.relatedAction.labelEn
      })
    : "";
  let relatedAction: FaqDirectoryItemViewModel["relatedAction"] = null;
  if (faq.relatedAction?.kind === "internal") {
    const href = relatedPagePath(faq, language, bootstrap.defaultLanguage);
    if (href && label) relatedAction = { href, kind: "internal", label, newTab: false };
  } else if (faq.relatedAction?.kind === "external") {
    const destination = resolveExternalDestination(
      bootstrap,
      language,
      faq.relatedAction.externalLinkKey
    );
    if (destination && label) relatedAction = { ...destination, kind: "external", label };
  }
  const category = faq.category
    ? {
        id: faq.category.id,
        key: faq.category.key,
        label: localizedString(language, { ar: faq.category.nameAr, en: faq.category.nameEn }),
        ordering: faq.category.ordering
      }
    : null;
  return {
    answer: sanitizeHtml(localizedString(language, { ar: faq.answerAr, en: faq.answerEn })),
    buttonStyle: blockButtonStyle(props.widget.config, "cards"),
    category,
    id: faq.id,
    question: localizedString(language, { ar: faq.questionAr, en: faq.questionEn }),
    relatedAction
  } satisfies FaqDirectoryItemViewModel;
}

function FaqsDirectory(props: Readonly<WidgetBlockProps>) {
  const { collections, language, widget } = props;
  const items = collections.faqs.map((faq) => faqItemModel(faq, props));
  const categoryByKey = new Map<string, FaqDirectoryCategoryViewModel>();
  for (const item of items) {
    if (item.category) categoryByKey.set(item.category.key, item.category);
  }
  const categories = [...categoryByKey.values()].sort(
    (left, right) => left.ordering - right.ordering
  );
  const labels: FaqDirectoryLabels = {
    all: contentText(widget, "allLabel") || (language === "ar" ? "الكل" : "All"),
    categories: language === "ar" ? "تصنيفات الأسئلة" : "FAQ categories",
    clear: contentText(widget, "clearLabel") || (language === "ar" ? "مسح البحث" : "Clear search"),
    emptyDescription:
      contentText(widget, "emptyDescription") ||
      (language === "ar" ? "يرجى المحاولة لاحقًا." : "Please check again later."),
    emptyTitle:
      contentText(widget, "emptyTitle") ||
      (language === "ar" ? "تحتاج مساعدة في استخدام Taskedin؟" : "Need help with Taskedin?"),
    noResultsDescription:
      contentText(widget, "noResultsDescription") ||
      (language === "ar" ? "جرّب بحثًا أو تصنيفًا آخر." : "Try another search or category."),
    noResultsTitle:
      contentText(widget, "noResultsTitle") ||
      (language === "ar" ? "لا توجد أسئلة مطابقة" : "No matching questions"),
    related: contentText(widget, "relatedLabel") || (language === "ar" ? "ذو صلة" : "Related"),
    result: contentText(widget, "resultLabel") || (language === "ar" ? "أسئلة" : "questions"),
    search:
      contentText(widget, "searchLabel") ||
      (language === "ar" ? "ابحث في الأسئلة والإجابات" : "Search questions and answers")
  };
  return (
    <FaqsWidgetFrame
      className="faqs-directory-section"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="faqs-directory-section__heading">
        <FaqsHeading widget={widget} />
      </div>
      <FaqDirectory
        categories={categories}
        categoriesEnabled={widget.config.categoriesEnabled !== false}
        headingId={`${widget.id}-list`}
        initialExpandedCount={Math.max(
          0,
          Math.min(items.length, configNumber(widget.config, "initialExpandedCount", 1))
        )}
        items={items}
        labels={labels}
        language={language}
        searchEnabled={widget.config.searchEnabled !== false}
        widgetId={widget.id}
      />
    </FaqsWidgetFrame>
  );
}

const nextStepIcons: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  grid: LayoutGrid,
  message: MessageSquare,
  play: Play,
  tag: Tag
};

function FaqsNextSteps(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const cards = contentItems(widget, "cards").filter(
    (card) => itemText(card, "title") || itemText(card, "description")
  );
  if (!contentText(widget, "title") && !cards.length) return null;
  return (
    <FaqsWidgetFrame className="faqs-next-steps" headingId={`${widget.id}-heading`} widget={widget}>
      <FaqsHeading widget={widget} />
      {cards.length ? (
        <div className="faqs-next-steps__grid">
          {cards.slice(0, 4).map((card, index) => {
            const Icon = nextStepIcons[itemText(card, "iconKey")] ?? LayoutGrid;
            const destination = resolveRepeatedItemDestination(
              { bootstrap, language },
              card,
              "action"
            );
            const actionLabel = itemText(card, "actionLabel");
            return (
              <article
                className="faqs-next-step-card"
                key={itemText(card, "id") || `${widget.id}-card-${index}`}
              >
                <span aria-hidden="true" className="faqs-next-step-card__icon">
                  <Icon size={25} strokeWidth={1.8} />
                </span>
                <h3>{itemText(card, "title")}</h3>
                <FormattedManagedText text={itemText(card, "description")} />
                {destination && actionLabel ? (
                  <ActionLink
                    buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(card, index))}
                    eventName="faq_next_step_click"
                    eventParams={{ cardId: itemText(card, "id") }}
                    href={destination.href}
                    label={actionLabel}
                    newTab={destination.newTab}
                    variant="text"
                  />
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </FaqsWidgetFrame>
  );
}

function FaqsCta(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  if (!contentText(widget, "title")) return null;
  return (
    <FaqsWidgetFrame className="faqs-cta" headingId={`${widget.id}-heading`} widget={widget}>
      <FaqsHeading widget={widget} />
      <WidgetActions {...props} />
    </FaqsWidgetFrame>
  );
}

export function FaqsWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: FaqsCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "faqsHero":
      return <FaqsHero {...props} />;
    case "faqsDirectory":
      return <FaqsDirectory {...props} />;
    case "faqsNextSteps":
      return <FaqsNextSteps {...props} />;
    case "faqsCta":
      return <FaqsCta {...props} />;
    default:
      return null;
  }
}
