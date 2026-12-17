"use client";

import { useEffect, useState } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import type { FeatureCategory, FeatureMetadata } from "../../lib/types";
import { localizedPageValue } from "../pages/page-localization";
import { SearchableSelect, type SearchOption } from "../searchable-select";

interface Reference {
  featureCategoryId?: string;
  featurePageId?: string;
}

export function changeCardSource<T extends Reference & { id: string; tone?: string }>(
  current: T,
  key: string,
  create: (id: string) => T
): T {
  if (sourceKey(current) === key) return current;
  const [kind, id] = key.split(":");
  const fresh = create(current.id);
  if (current.tone) fresh.tone = current.tone;
  if (kind === "manual") return fresh;
  if (!id) return current;
  if (kind === "category") return { ...fresh, featureCategoryId: id };
  if (kind === "feature") return { ...fresh, featurePageId: id };
  return current;
}

function sourceKey(card: Reference) {
  if (card.featureCategoryId) return `category:${card.featureCategoryId}`;
  if (card.featurePageId) return `feature:${card.featurePageId}`;
  return "manual";
}

export function choicesWithUsage(
  options: readonly SearchOption[],
  cards: readonly Reference[],
  index: number,
  usage: (position: number) => string
) {
  const other = new Map<string, number>();
  cards.forEach((card, position) => {
    const key = sourceKey(card);
    if (key !== "manual" && position !== index && !other.has(key)) other.set(key, position + 1);
  });
  return options.map((option) => {
    const position = other.get(option.value);
    return position ? { ...option, badge: usage(position) } : option;
  });
}

export function useFeatureReferenceOptions() {
  const { api } = useAuth();
  const { locale, t } = useOptionalAdminI18n();
  const [data, setData] = useState<{
    features: FeatureMetadata[];
    categories: FeatureCategory[];
  }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([api.features(), api.featureCategories()]).then(
      ([features, categories]) => {
        if (active) setData({ features, categories });
      },
      () => {
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [api]);

  const options: SearchOption[] = [{ value: "manual", label: t("widgets.feature.manual") }];
  const hidden = new Set<string>();
  const unavailable = t("common.values.unavailable");
  const otherLocale = locale === "ar" ? "en" : "ar";
  if (data) {
    const published = new Set<string>();
    for (const item of data.features) {
      if (item.page.status === "ARCHIVED") continue;
      if (item.page.status === "PUBLISHED" && item.showOnIndex && item.categoryId)
        published.add(item.categoryId);
      const names = { ar: item.nameAr || item.page.titleAr, en: item.nameEn || item.page.titleEn };
      options.push({
        value: sourceKey({ featurePageId: item.pageId }),
        label: localizedPageValue(locale, names, unavailable),
        group: t("widgets.feature.entries"),
        detail: names[otherLocale] || undefined,
        keywords: [
          item.page.titleAr,
          item.page.titleEn,
          item.page.slugAr,
          item.page.slugEn,
          item.category?.nameAr,
          item.category?.nameEn
        ].join(" ")
      });
    }
    for (const item of data.categories) {
      const names = { ar: item.nameAr, en: item.nameEn };
      if (!published.has(item.id)) hidden.add(item.id);
      options.push({
        value: sourceKey({ featureCategoryId: item.id }),
        label: localizedPageValue(locale, names, unavailable),
        group: t("widgets.feature.category"),
        detail: hidden.has(item.id)
          ? t("widgets.feature.categoryHidden")
          : names[otherLocale] || undefined,
        keywords: [names[otherLocale], item.slugAr, item.slugEn].join(" ")
      });
    }
  }
  const status = failed
    ? t("content.features.errors.load")
    : data
      ? undefined
      : t("common.loading.default");
  return {
    options,
    hidden,
    status,
    titleFor: (card: Reference) =>
      sourceKey(card) === "manual"
        ? undefined
        : (options.find((item) => item.value === sourceKey(card))?.label ?? status ?? unavailable)
  };
}

export function FeatureReferenceSelect({
  source,
  cards,
  index,
  onChange
}: Readonly<{
  source: ReturnType<typeof useFeatureReferenceOptions>;
  cards: readonly Reference[];
  index: number;
  onChange: (value: string) => void;
}>) {
  const { t, number } = useOptionalAdminI18n();
  const card = cards[index];
  if (!card) return null;
  const value = sourceKey(card);
  const options = choicesWithUsage(source.options, cards, index, (position) =>
    t("widgets.feature.alreadyUsed", { index: number(position) })
  );
  return (
    <>
      <SearchableSelect
        label={t("widgets.feature.source")}
        value={value}
        placeholder={source.status ?? t("common.values.unavailable")}
        options={options}
        onChange={(next) => {
          if (next !== value) onChange(next);
        }}
      />
      {source.status ? <small role="status">{source.status}</small> : null}
      {card.featureCategoryId ? (
        <small className="muted">
          {t(
            source.hidden.has(card.featureCategoryId)
              ? "widgets.feature.categoryHidden"
              : "widgets.feature.categoryHint"
          )}
        </small>
      ) : null}
    </>
  );
}
