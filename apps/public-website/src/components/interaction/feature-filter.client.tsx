"use client";

import { ArrowRight, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type {
  PublicFeatureIconKey,
  BlockButtonStyle,
  FeatureDirectoryDisplay
} from "@taskedin/shared-types-validation";

import { formatLocalizedNumber } from "../../lib/localized-number";
import { CmsLink } from "../ui/cms-link";
import { CmsMedia } from "../ui/cms-media";
import { DiscoveryEmpty } from "../ui/discovery-empty";
import { PointerGlowGrid } from "./pointer-glow-grid.client";
import { FeatureIcon } from "../ui/feature-icon";
import type { SelectedPublicMedia } from "../../lib/public-media";

export interface FeatureFilterCategory {
  id: string;
  label: string;
}

export interface FeatureFilterItem {
  buttonStyle?: BlockButtonStyle;
  actionLabel: string;
  categoryId: string;
  categoryLabel: string;
  href: string;
  iconKey: PublicFeatureIconKey;
  icon?: SelectedPublicMedia | null;
  image?: SelectedPublicMedia | null;
  id: string;
  summary: string;
  title: string;
}

function searchText(value: string, language: "ar" | "en") {
  return value
    .toLocaleLowerCase(language)
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function matchesFeatureSearch(
  item: Pick<FeatureFilterItem, "title" | "summary" | "categoryLabel">,
  terms: readonly string[],
  language: "ar" | "en"
) {
  if (!terms.length) return true;
  const text = searchText(`${item.title} ${item.summary} ${item.categoryLabel}`, language);
  return terms.every((term) => text.includes(term));
}

export function FeatureFilter({
  allLabel,
  categories,
  direction,
  display,
  hasHeading,
  emptyLabel,
  filterLabel,
  id,
  items,
  initialCategoryId,
  language,
  searchLabel
}: Readonly<{
  allLabel: string;
  categories: FeatureFilterCategory[];
  direction: "ltr" | "rtl";
  display: FeatureDirectoryDisplay;
  hasHeading: boolean;
  emptyLabel: string;
  filterLabel: string;
  id: string;
  items: FeatureFilterItem[];
  initialCategoryId?: string;
  language: "ar" | "en";
  searchLabel?: string;
}>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const CardHeading = hasHeading ? "h3" : "h2";
  const [activeCategoryId, setActiveCategoryId] = useState(() =>
    initialCategoryId && categories.some((category) => category.id === initialCategoryId)
      ? initialCategoryId
      : "all"
  );
  const [query, setQuery] = useState("");
  const terms = searchText(query, language).split(" ").filter(Boolean);
  const isFiltering = activeCategoryId !== "all" || terms.length > 0;
  const visibleItems = items.filter(
    (item) =>
      (activeCategoryId === "all" || item.categoryId === activeCategoryId) &&
      matchesFeatureSearch(item, terms, language)
  );
  const isArabic = language === "ar";
  const inputLabel = searchLabel || (isArabic ? "ابحث عن ميزة" : "Search features");
  const resultLabel = isArabic
    ? `عدد المميزات: ${formatLocalizedNumber(visibleItems.length, language)}`
    : `${visibleItems.length} ${visibleItems.length === 1 ? "feature" : "features"}`;
  const gridId = `${id}-results`;

  useEffect(() => {
    if (!initialCategoryId || window.location.hash || window.self !== window.top) return;
    const heading = document.getElementById(`${id}-heading`);
    if (!heading) return;
    const frame = requestAnimationFrame(() => {
      heading.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth"
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [id, initialCategoryId]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.dataset.featuresFilterEnhanced = "true";
    return () => {
      root.dataset.featuresFilterEnhanced = "false";
    };
  }, []);

  return (
    <div
      className="features-filtered-listing"
      data-features-filter-enhanced="false"
      dir={direction}
      ref={rootRef}
    >
      <div className="features-filter" data-feature-controls>
        <div className="features-filter__search" role="search">
          <label className="sr-only" htmlFor={`${id}-search`}>
            {inputLabel}
          </label>
          <Search aria-hidden size={20} />
          <input
            autoComplete="off"
            id={`${id}-search`}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder={inputLabel}
            ref={searchRef}
            type="search"
            value={query}
          />
        </div>
        <div className="features-filter__row">
          <div className="features-filter__chips" role="group" aria-label={filterLabel}>
            <button
              aria-pressed={activeCategoryId === "all"}
              className="features-filter__chip"
              onClick={() => setActiveCategoryId("all")}
              type="button"
            >
              {allLabel}
            </button>
            {categories.map((category) => (
              <button
                aria-pressed={activeCategoryId === category.id}
                className="features-filter__chip"
                key={category.id}
                onClick={() => setActiveCategoryId(category.id)}
                type="button"
              >
                {category.label}
              </button>
            ))}
          </div>
          <p className="features-filter__count" role="status">
            {resultLabel}
          </p>
        </div>
      </div>
      {visibleItems.length ? (
        <PointerGlowGrid
          selector=".features-card"
          className="features-card-grid"
          id={gridId}
          role="list"
        >
          {visibleItems.map((item) => {
            return (
              <article className="features-card" key={item.id} role="listitem">
                {display.showCardIcon || display.showCardTitle ? (
                  <div className="features-card__heading">
                    {display.showCardIcon ? (
                      <span aria-hidden="true" className="features-card__icon">
                        {item.icon ? (
                          <CmsMedia media={item.icon} sizes="42px" />
                        ) : (
                          <FeatureIcon iconKey={item.iconKey} size={42} strokeWidth={1.6} />
                        )}
                      </span>
                    ) : null}
                    {display.showCardTitle ? (
                      <CardHeading className="features-card__title">{item.title}</CardHeading>
                    ) : null}
                  </div>
                ) : null}
                {display.showCardCategory && item.categoryLabel ? (
                  <span className="features-card__category">{item.categoryLabel}</span>
                ) : null}
                {display.showCardDescription && item.summary ? <p>{item.summary}</p> : null}
                {item.image ? (
                  <CmsMedia
                    media={item.image}
                    sizes="(max-width: 599px) 90vw, (max-width: 839px) 46vw, (max-width: 1599px) 30vw, 328px"
                  />
                ) : null}
                {display.showCardButton && item.actionLabel ? (
                  <span className="features-card__action">
                    <CmsLink
                      buttonStyle={item.buttonStyle}
                      href={item.href}
                      kind="internal"
                      state="enabled"
                      variant="text"
                    >
                      <span>{item.actionLabel}</span>
                      <span className="sr-only"> {item.title}</span>
                      <ArrowRight aria-hidden className="features-card__arrow" size={18} />
                    </CmsLink>
                  </span>
                ) : (
                  <a href={item.href} className="features-card__link" aria-label={item.title} />
                )}
              </article>
            );
          })}
        </PointerGlowGrid>
      ) : (
        <DiscoveryEmpty
          kind="features"
          language={isArabic ? "ar" : "en"}
          message={
            terms.length
              ? isArabic
                ? "لا توجد مميزات مطابقة لبحثك."
                : "No features match your search."
              : emptyLabel
          }
        >
          {isFiltering ? (
            <button
              className="features-filter__action"
              onClick={() => {
                setQuery("");
                setActiveCategoryId("all");
                searchRef.current?.focus();
              }}
              type="button"
            >
              {isArabic ? "امسح البحث والفلاتر" : "Clear search and filters"}
            </button>
          ) : null}
        </DiscoveryEmpty>
      )}
    </div>
  );
}
