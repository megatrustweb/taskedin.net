"use client";

import { ArrowLeftRight } from "lucide-react";
import { SortableItemCards } from "./sortable-item-cards";
import { useEffect, useState } from "react";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import type { FAQItem } from "../../lib/types";
import { Badge, Button, Field, LocalizedAdminMessage, SelectInput } from "../ui";
import {
  addHomeFaq,
  defaultHomeFaqColumns,
  maximumHomeFaqsPerColumn,
  normalizeHomeFaqColumns,
  transferHomeFaq,
  type HomeFaqColumnKey,
  type HomeFaqColumns
} from "./home-faq-selection-state";

function configuredColumns(value: WidgetEditorValue, faqs: FAQItem[]) {
  const one = value.config.faqColumnOneIds;
  const two = value.config.faqColumnTwoIds;
  const hasExplicitColumns =
    (Array.isArray(one) && one.length > 0) || (Array.isArray(two) && two.length > 0);
  return normalizeHomeFaqColumns(
    hasExplicitColumns
      ? {
          columnOneIds: Array.isArray(one) ? one : [],
          columnTwoIds: Array.isArray(two) ? two : []
        }
      : defaultHomeFaqColumns(faqs.filter((faq) => faq.status === "PUBLISHED")),
    faqs
  );
}

export function HomeFaqSelectionEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, number, t } = translator;
  const { api } = useAuth();
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .faqs()
      .then((records) => {
        if (!active) return;
        setFaqs(records);
        setIsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        void loadError;
        setError(t("widgets.homeFaq.error"));
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, t]);

  const questionLabel = (faq: FAQItem) =>
    (locale === "ar"
      ? faq.questionAr.trim() || faq.questionEn.trim()
      : faq.questionEn.trim() || faq.questionAr.trim()) || t("widgets.homeFaq.untitled");

  const columns = configuredColumns(value, faqs);
  const faqById = new Map(faqs.map((faq) => [faq.id, faq]));
  const selectedIds = [...columns.columnOneIds, ...columns.columnTwoIds];
  const selectableFaqs = faqs.filter(
    (faq) => faq.status === "PUBLISHED" && !selectedIds.includes(faq.id)
  );
  const commit = (next: HomeFaqColumns) =>
    onChange({
      ...value,
      config: {
        ...value.config,
        faqColumnOneIds: next.columnOneIds,
        faqColumnTwoIds: next.columnTwoIds
      }
    });

  const renderColumn = (column: HomeFaqColumnKey, label: string) => {
    const ids = columns[column];
    const otherColumn = column === "columnOneIds" ? "columnTwoIds" : "columnOneIds";
    return (
      <section aria-label={label} className="home-faq-selector__column">
        <SortableItemCards
          items={ids.map((id) => ({ id }))}
          labels={{ title: label, item: t("common.cards.question") }}
          description={
            <Badge tone={ids.length === maximumHomeFaqsPerColumn ? "green" : "orange"}>
              {number(ids.length)} / {number(maximumHomeFaqsPerColumn)}
            </Badge>
          }
          titleFor={({ id }) => {
            const faq = faqById.get(id);
            return faq ? questionLabel(faq) : undefined;
          }}
          commit={(next) => commit({ ...columns, [column]: next.map((i) => i.id) })}
        >
          {({ id }) => {
            const faq = faqById.get(id);
            if (!faq) return null;
            const labelText = questionLabel(faq);
            return (
              <article className="home-faq-selector__item" key={id}>
                <div className="home-faq-selector__copy">
                  <div className="row">
                    <Badge tone={faq.status === "PUBLISHED" ? "green" : "orange"}>
                      {formatAdminDomainLabel(
                        `status.${faq.status}` as AdminDomainLabel,
                        translator
                      )}
                    </Badge>
                    {faq.category ? (
                      <small className="muted">
                        {locale === "ar"
                          ? faq.category.nameAr || faq.category.nameEn
                          : faq.category.nameEn || faq.category.nameAr}
                      </small>
                    ) : null}
                  </div>
                  <strong>{labelText}</strong>
                  {(locale === "ar" ? faq.questionEn : faq.questionAr).trim() ? (
                    <span dir={locale === "ar" ? "ltr" : "rtl"}>
                      {locale === "ar" ? faq.questionEn : faq.questionAr}
                    </span>
                  ) : null}
                </div>
                <div className="home-faq-selector__actions">
                  <Button
                    aria-label={t("widgets.actions.moveOtherColumnNamed", { name: labelText })}
                    disabled={columns[otherColumn].length >= maximumHomeFaqsPerColumn}
                    onClick={() => commit(transferHomeFaq(columns, column, id))}
                    type="button"
                    variant="secondary"
                  >
                    <ArrowLeftRight aria-hidden size={16} />
                  </Button>
                </div>
              </article>
            );
          }}
        </SortableItemCards>
        {ids.length < maximumHomeFaqsPerColumn && selectableFaqs.length > 0 ? (
          <Field label={t("widgets.homeFaq.addToColumn", { column: label })}>
            <SelectInput
              aria-label={t("widgets.homeFaq.addToColumn", { column: label })}
              onChange={(event) => {
                if (!event.target.value) return;
                commit(addHomeFaq(columns, column, event.target.value));
                event.target.value = "";
              }}
              value=""
            >
              <option value="">{t("widgets.homeFaq.selectPlaceholder")}</option>
              {selectableFaqs.map((faq) => (
                <option key={faq.id} value={faq.id}>
                  {questionLabel(faq)}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
      </section>
    );
  };

  return (
    <section aria-label={t("widgets.homeFaq.title")} className="home-faq-selector">
      <div className="home-faq-selector__heading">
        <div>
          <strong>{t("widgets.homeFaq.title")}</strong>
          <p className="muted">{t("widgets.homeFaq.description")}</p>
        </div>
        <Badge tone={selectedIds.length > 0 ? "green" : "orange"}>
          {t("widgets.homeFaq.selectedCount", { count: number(selectedIds.length) })}
        </Badge>
      </div>
      {isLoading ? <p className="muted">{t("widgets.homeFaq.loading")}</p> : null}
      {error ? (
        <p className="notice">
          <LocalizedAdminMessage message={error} />
        </p>
      ) : null}
      {!isLoading && faqs.length === 0 ? (
        <p className="home-faq-selector__empty">{t("widgets.homeFaq.empty")}</p>
      ) : null}
      {faqs.length > 0 ? (
        <div className="home-faq-selector__columns">
          {renderColumn("columnOneIds", t("widgets.homeFaq.columnOne"))}
          {renderColumn("columnTwoIds", t("widgets.homeFaq.columnTwo"))}
        </div>
      ) : null}
      {selectedIds.some((id) => faqById.get(id)?.status !== "PUBLISHED") ? (
        <p className="notice">{t("widgets.homeFaq.unpublished")}</p>
      ) : null}
    </section>
  );
}
