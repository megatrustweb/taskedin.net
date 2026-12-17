import { localizedString } from "../../lib/i18n";
import { FaqAccordion } from "../interaction/faq-accordion.client";
import {
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions,
  WidgetHeading
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { resolveHomeFaqColumns } from "./home-faq-selection";

export function FaqWidget({
  bootstrap,
  collections,
  language,
  widget
}: Readonly<WidgetBlockProps>) {
  const faqs = collections.faqs.flatMap((faq) => {
    const answer = localizedString(language, { ar: faq.answerAr, en: faq.answerEn });
    const question = localizedString(language, { ar: faq.questionAr, en: faq.questionEn });
    return answer || question ? [{ answer, faq, question }] : [];
  });
  const hasIntro = hasHeading(widget);
  const hasAction = hasSafeWidgetAction({ bootstrap, language, widget });
  const faqById = new Map(faqs.map((item) => [item.faq.id, item]));
  const columns = resolveHomeFaqColumns(
    faqs.map(({ faq }) => faq.id),
    widget.config
  );
  const selectedFaqs = [columns.columnOneIds, columns.columnTwoIds].flatMap((ids, column) =>
    ids.flatMap((id) => {
      const item = faqById.get(id);
      return item ? [{ ...item, column: column as 0 | 1 }] : [];
    })
  );
  if (!hasIntro && selectedFaqs.length === 0 && !hasAction) return null;

  return (
    <HomeWidgetFrame className="home-faq" headingId={`${widget.id}-heading`} widget={widget}>
      {hasIntro || hasAction ? (
        <div className="home-faq__intro">
          {hasIntro ? <WidgetHeading widget={widget} /> : null}
          {hasAction ? (
            <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
          ) : null}
        </div>
      ) : null}
      {selectedFaqs.length > 0 ? (
        <FaqAccordion
          intensity={
            widget.presentation.dispatch === "home" ? widget.presentation.value.intensity : 0
          }
          items={selectedFaqs.map(({ answer, column, faq, question }) => ({
            answer,
            column,
            id: faq.id,
            question
          }))}
          layout="twoColumns"
          sectionMotion={
            widget.presentation.dispatch === "home" ? widget.presentation.value.motion : "none"
          }
          widgetId={widget.id}
        />
      ) : null}
    </HomeWidgetFrame>
  );
}
