"use client";

import { ArrowRight, Minus, Plus, Search, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { plainTextFromHtml, sanitizeHtml } from "../../lib/rich-text";
import type { SupportedLanguage } from "../../lib/types";
import { TrackedLink } from "../tracked-link";
import type { BlockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { withButtonStyle } from "../ui/button-style";
import { LocalizedNumber } from "../ui/localized-number";

export interface FaqDirectoryCategoryViewModel {
  id: string;
  key: string;
  label: string;
  ordering: number;
}

export interface FaqDirectoryItemViewModel {
  buttonStyle?: BlockButtonStyle;
  answer: string;
  category: FaqDirectoryCategoryViewModel | null;
  id: string;
  question: string;
  relatedAction: {
    href: string;
    kind: "external" | "internal";
    label: string;
    newTab: boolean;
  } | null;
}

export interface FaqDirectoryLabels {
  all: string;
  categories: string;
  clear: string;
  emptyDescription: string;
  emptyTitle: string;
  noResultsDescription: string;
  noResultsTitle: string;
  related: string;
  result: string;
  search: string;
}

function normalizedSearchValue(value: string, language: SupportedLanguage) {
  const text = value
    .trim()
    .replace(/\s+/gu, " ")
    .toLocaleLowerCase(language === "ar" ? "ar-EG" : "en-US");
  if (language !== "ar") return text;
  // Match unvocalized queries against copy with tashkeel or a different alef.
  return text
    .replace(/ـ|[\u064b-\u065f]|\u0670/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي");
}

export function filterFaqDirectoryItems(
  items: readonly FaqDirectoryItemViewModel[],
  categoryKey: string,
  search: string,
  language: SupportedLanguage
) {
  const term = normalizedSearchValue(search, language);
  return items.filter((item) => {
    if (categoryKey && item.category?.key !== categoryKey) return false;
    if (!term) return true;
    return normalizedSearchValue(
      [item.question, plainTextFromHtml(item.answer), item.category?.label ?? ""].join(" "),
      language
    ).includes(term);
  });
}

function safeId(value: string) {
  const normalized = value.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return normalized || "faq";
}

function FaqDirectoryItem({
  enhanced,
  expanded,
  item,
  labels,
  onToggle,
  widgetId
}: Readonly<{
  enhanced: boolean;
  expanded: boolean;
  item: FaqDirectoryItemViewModel;
  labels: FaqDirectoryLabels;
  onToggle: () => void;
  widgetId: string;
}>) {
  const prefix = `${safeId(widgetId)}-${safeId(item.id)}`;
  const buttonId = `${prefix}-question`;
  const regionId = `${prefix}-answer`;
  return (
    <article className="faqs-directory-item">
      <h3>
        <button
          disabled={!enhanced}
          aria-controls={regionId}
          aria-expanded={expanded}
          className="faqs-directory-item__question"
          id={buttonId}
          onClick={onToggle}
          type="button"
        >
          <span className="faqs-directory-item__question-copy">
            {item.category ? (
              <span className="faqs-directory-item__category">{item.category.label}</span>
            ) : null}
            <span>{item.question}</span>
          </span>
          <span aria-hidden="true" className="faqs-directory-item__indicator">
            {expanded ? <Minus size={20} /> : <Plus size={20} />}
          </span>
        </button>
      </h3>
      <div
        aria-labelledby={buttonId}
        className="faqs-directory-item__answer"
        hidden={!expanded}
        id={regionId}
        role="region"
      >
        <div
          className="faqs-directory-item__rich-text"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.answer) }}
        />
        {item.relatedAction ? (
          <p className="faqs-directory-item__related">
            <span>{labels.related}</span>{" "}
            <TrackedLink
              className={withButtonStyle("faqs-directory-item__related-link", item.buttonStyle)}
              eventName="faq_related_action_click"
              eventParams={{ faqId: item.id }}
              href={item.relatedAction.href}
              navigation={item.relatedAction.kind}
              rel={item.relatedAction.newTab ? "noopener noreferrer" : undefined}
              target={item.relatedAction.newTab ? "_blank" : undefined}
            >
              {item.relatedAction.label}
              <ArrowRight aria-hidden className="faqs-directional-icon" size={16} />
            </TrackedLink>
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function FaqDirectory({
  categories,
  categoriesEnabled,
  headingId,
  initialExpandedCount,
  items,
  labels,
  language,
  searchEnabled,
  widgetId
}: Readonly<{
  categories: FaqDirectoryCategoryViewModel[];
  categoriesEnabled: boolean;
  headingId: string;
  initialExpandedCount: number;
  items: FaqDirectoryItemViewModel[];
  labels: FaqDirectoryLabels;
  language: SupportedLanguage;
  searchEnabled: boolean;
  widgetId: string;
}>) {
  const [categoryKey, setCategoryKey] = useState("");
  const [search, setSearch] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [expandedIds, setExpandedIds] = useState(
    () => new Set(items.slice(0, initialExpandedCount).map((item) => item.id))
  );
  const searchId = `${safeId(widgetId)}-search`;
  const counts = useMemo(() => {
    const countsByTopic = new Map<string, number>();
    for (const item of items) {
      if (item.category)
        countsByTopic.set(item.category.key, (countsByTopic.get(item.category.key) ?? 0) + 1);
    }
    return countsByTopic;
  }, [items]);
  const filtered = useMemo(
    () => filterFaqDirectoryItems(items, categoryKey, search, language),
    [categoryKey, items, language, search]
  );
  useEffect(() => setEnhanced(true), []);

  if (!items.length) {
    return (
      <div className="faqs-directory-empty" role="status">
        <h3>{labels.emptyTitle}</h3>
        <p>{labels.emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="faqs-directory" data-faq-enhanced={enhanced ? "true" : "false"}>
      <div className="faqs-directory__toolbar">
        {searchEnabled ? (
          <div className="faqs-directory__search">
            <Search aria-hidden size={21} />
            <label className="sr-only" htmlFor={searchId}>
              {labels.search}
            </label>
            <input
              id={searchId}
              ref={searchField}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={labels.search}
              type="search"
              value={search}
            />
            {search ? (
              <button
                aria-label={labels.clear}
                onClick={() => {
                  setSearch("");
                  searchField.current?.focus();
                }}
                type="button"
              >
                <X aria-hidden size={19} />
              </button>
            ) : null}
          </div>
        ) : null}
        {categoriesEnabled && categories.length ? (
          <div aria-label={labels.categories} className="faqs-directory__categories" role="group">
            <button aria-pressed={!categoryKey} onClick={() => setCategoryKey("")} type="button">
              {labels.all}
              <span aria-hidden="true">
                <LocalizedNumber language={language} value={items.length} />
              </span>
            </button>
            {categories.map((category) => (
              <button
                aria-pressed={categoryKey === category.key}
                key={category.id}
                onClick={() => setCategoryKey(category.key)}
                type="button"
              >
                {category.label}
                <span aria-hidden="true">
                  <LocalizedNumber language={language} value={counts.get(category.key) ?? 0} />
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <p aria-live="polite" className="faqs-directory__count">
        <span>{labels.result}</span>{" "}
        <strong>
          <LocalizedNumber language={language} value={filtered.length} />
        </strong>
      </p>

      {filtered.length ? (
        <div className="faqs-directory__list" id={headingId}>
          {filtered.map((item) => (
            <FaqDirectoryItem
              enhanced={enhanced}
              expanded={!enhanced || expandedIds.has(item.id)}
              item={item}
              key={item.id}
              labels={labels}
              onToggle={() =>
                setExpandedIds((current) => {
                  const next = new Set(current);
                  if (next.has(item.id)) next.delete(item.id);
                  else next.add(item.id);
                  return next;
                })
              }
              widgetId={widgetId}
            />
          ))}
        </div>
      ) : (
        <div className="faqs-directory-empty" role="status">
          <SearchX aria-hidden size={32} />
          <h3>{labels.noResultsTitle}</h3>
          <p>{labels.noResultsDescription}</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategoryKey("");
              searchField.current?.focus();
            }}
          >
            {labels.all} · <LocalizedNumber language={language} value={items.length} />
          </button>
        </div>
      )}
    </div>
  );
}
