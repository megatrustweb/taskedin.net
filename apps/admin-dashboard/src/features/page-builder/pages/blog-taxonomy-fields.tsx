import { Search, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { localizedPageValue } from "../../../components/pages/page-localization";
import {
  filterOptions,
  SearchableSelect,
  type SearchOption
} from "../../../components/searchable-select";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { BlogCategory, BlogTag } from "../../../lib/types";
import styles from "./blog-page-settings.module.css";

// Matches BlogPageTaxonomyDto on the API.
const tagLimit = 100;

type Props = {
  categories: readonly BlogCategory[];
  tags: readonly BlogTag[];
  categoryId: string;
  selected: readonly string[];
  disabled: boolean;
  onCategoryChange: (id: string) => void;
  onTagsChange: (ids: string[]) => void;
};

export function BlogTaxonomyFields({
  categories,
  tags,
  categoryId,
  selected,
  disabled,
  onCategoryChange,
  onTagsChange
}: Readonly<Props>) {
  const { locale, t, number, plural } = useAdminI18n();
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const group = useId();
  const unavailable = t("common.values.unavailable");

  function option({ id, nameAr, nameEn, slugAr, slugEn }: BlogCategory): SearchOption {
    const label = localizedPageValue(locale, { ar: nameAr, en: nameEn }, unavailable);
    const other = locale === "ar" ? nameEn : nameAr;
    return {
      value: id,
      label,
      detail: other && other !== label ? other : undefined,
      keywords: [slugAr, slugEn].join(" ")
    };
  }

  const options = tags.map(option);
  const byId = new Map(options.map((tag) => [tag.value, tag]));
  const matches = filterOptions(options, query);
  const checked = new Set(selected);
  const full = checked.size >= tagLimit;
  function remove(id: string) {
    onTagsChange(selected.filter((item) => item !== id));
  }

  return (
    <fieldset className={styles.fields} disabled={disabled}>
      <SearchableSelect
        label={t("content.blog.fields.category")}
        options={[
          { value: "", label: t("content.blog.values.uncategorized") },
          ...categories.map(option)
        ]}
        value={categoryId}
        disabled={disabled}
        placeholder={unavailable}
        onChange={onCategoryChange}
      />
      <section className={styles.tags} role="group" aria-labelledby={group}>
        <div className={styles.tagHeading}>
          <strong id={group}>{t("content.blog.tags.group")}</strong>
          <span role="status">{plural("common.selection.count", selected.length)}</span>
        </div>
        {selected.length > 0 && (
          <div className={styles.chips}>
            {selected.map((id) => {
              const name = byId.get(id)?.label ?? unavailable;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={t("content.blog.tags.remove", { name })}
                  onClick={() => {
                    remove(id);
                    search.current?.focus({ preventScroll: true });
                  }}
                >
                  <bdi>{name}</bdi>
                  <X size={14} aria-hidden />
                </button>
              );
            })}
          </div>
        )}
        {full && (
          <small role="status">{t("content.blog.tags.limit", { count: number(tagLimit) })}</small>
        )}
        {options.length ? (
          <>
            <div className={styles.search}>
              <Search size={17} aria-hidden />
              <input
                ref={search}
                type="search"
                aria-label={t("content.blog.tags.search")}
                placeholder={t("content.blog.tags.search")}
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </div>
            {matches.length ? (
              <div className={styles.list}>
                {matches.map(({ value, label, detail }) => {
                  const active = checked.has(value);
                  return (
                    <label key={value}>
                      <input
                        type="checkbox"
                        checked={active}
                        disabled={full && !active}
                        onChange={(event) =>
                          event.currentTarget.checked
                            ? onTagsChange([...selected, value])
                            : remove(value)
                        }
                      />
                      <bdi>{label}</bdi>
                      {detail && (
                        <span aria-hidden>
                          <bdi>{detail}</bdi>
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            ) : (
              <p role="status">{t("common.picker.empty")}</p>
            )}
          </>
        ) : (
          <p role="status">{t("content.collections.blogTags.empty")}</p>
        )}
      </section>
    </fieldset>
  );
}
