"use client";

import type { Dispatch, SetStateAction } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { BlogCategory, BlogTag, CmsPage, PageStatus } from "../../lib/types";
import { LocalizedField, type LocalizedFieldLanguage } from "../localized-field";
import { MediaPicker } from "../media/media-picker";
import { Field, SelectInput, TextInput } from "../ui";
import type { BlogPostForm } from "./blog-post-form";

export function BlogPostEditorFields({
  categories,
  form,
  pages,
  setForm,
  tags
}: Readonly<{
  categories: BlogCategory[];
  form: BlogPostForm;
  pages: CmsPage[];
  setForm: Dispatch<SetStateAction<BlogPostForm>>;
  tags: BlogTag[];
}>) {
  const i18n = useAdminI18n();
  const { locale, t } = i18n;

  function updateLocalized(
    base: "title" | "slug" | "excerpt" | "content" | "authorName" | "canonicalUrl" | "ctaLabel",
    language: LocalizedFieldLanguage,
    value: string
  ) {
    const key = `${base}${language === "ar" ? "Ar" : "En"}` as keyof BlogPostForm;
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <>
      <div className="grid cols-2">
        <LocalizedField
          label={t("content.blog.fields.title")}
          onChange={(language, value) => updateLocalized("title", language, value)}
          required
          value={{ ar: form.titleAr, en: form.titleEn }}
        />
        <LocalizedField
          direction="ltr"
          label={t("content.blog.fields.slug")}
          onChange={(language, value) => updateLocalized("slug", language, value)}
          required
          value={{ ar: form.slugAr, en: form.slugEn }}
        />
        <LocalizedField
          kind="formattedText"
          label={t("content.blog.fields.excerpt")}
          onChange={(language, value) => updateLocalized("excerpt", language, value)}
          value={{ ar: form.excerptAr, en: form.excerptEn }}
        />
        <LocalizedField
          label={t("content.blog.fields.ctaLabel")}
          onChange={(language, value) => updateLocalized("ctaLabel", language, value)}
          value={{ ar: form.ctaLabelAr, en: form.ctaLabelEn }}
        />
        <LocalizedField
          kind="richText"
          label={t("content.blog.fields.content")}
          onChange={(language, value) => updateLocalized("content", language, value)}
          value={{ ar: form.contentAr, en: form.contentEn }}
        />
        <LocalizedField
          label={t("content.blog.fields.authorName")}
          onChange={(language, value) => updateLocalized("authorName", language, value)}
          value={{ ar: form.authorNameAr, en: form.authorNameEn }}
        />
        <LocalizedField
          direction="ltr"
          label={t("content.blog.fields.canonicalUrl")}
          onChange={(language, value) => updateLocalized("canonicalUrl", language, value)}
          value={{ ar: form.canonicalUrlAr, en: form.canonicalUrlEn }}
        />
        <Field label={t("content.blog.fields.page")}>
          <SelectInput
            onChange={(event) => setForm((current) => ({ ...current, pageId: event.target.value }))}
            value={form.pageId}
          >
            <option value="">{t("content.blog.values.unlinked")}</option>
            {pages.map((page) => (
              <option key={page.id} value={page.id}>
                {locale === "ar"
                  ? `${page.titleAr} / ${page.titleEn}`
                  : `${page.titleEn} / ${page.titleAr}`}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={t("content.blog.fields.category")}>
          <SelectInput
            onChange={(event) =>
              setForm((current) => ({ ...current, categoryId: event.target.value }))
            }
            value={form.categoryId}
          >
            <option value="">{t("content.blog.values.uncategorized")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {locale === "ar"
                  ? `${category.nameAr} / ${category.nameEn}`
                  : `${category.nameEn} / ${category.nameAr}`}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={t("content.blog.fields.readingTimeEn")}>
          <TextInput
            min={1}
            onChange={(event) =>
              setForm((current) => ({ ...current, readingTimeMinutesEn: event.target.value }))
            }
            type="number"
            value={form.readingTimeMinutesEn}
          />
        </Field>
        <Field label={t("content.blog.fields.readingTimeAr")}>
          <TextInput
            min={1}
            onChange={(event) =>
              setForm((current) => ({ ...current, readingTimeMinutesAr: event.target.value }))
            }
            type="number"
            value={form.readingTimeMinutesAr}
          />
        </Field>
        <MediaPicker
          label={t("content.blog.fields.cover")}
          onChange={(coverMediaId) => setForm((current) => ({ ...current, coverMediaId }))}
          value={form.coverMediaId}
        />
        <Field label={t("content.blog.fields.status")}>
          <SelectInput
            onChange={(event) =>
              setForm((current) => ({ ...current, status: event.target.value as PageStatus }))
            }
            value={form.status}
          >
            <option value="DRAFT">{formatAdminDomainLabel("status.DRAFT", i18n)}</option>
            <option value="PUBLISHED">{formatAdminDomainLabel("status.PUBLISHED", i18n)}</option>
            <option value="ARCHIVED">{formatAdminDomainLabel("status.ARCHIVED", i18n)}</option>
          </SelectInput>
        </Field>
        <Field label={t("content.blog.fields.publishedAt")}>
          <TextInput
            dir="ltr"
            onChange={(event) =>
              setForm((current) => ({ ...current, publishedAt: event.target.value }))
            }
            type="datetime-local"
            value={form.publishedAt}
          />
        </Field>
        <Field label={t("content.blog.fields.scheduledAt")}>
          <TextInput
            dir="ltr"
            onChange={(event) =>
              setForm((current) => ({ ...current, scheduledAt: event.target.value }))
            }
            type="datetime-local"
            value={form.scheduledAt}
          />
        </Field>
        <Field label={t("content.blog.fields.featured")}>
          <SelectInput
            onChange={(event) =>
              setForm((current) => ({ ...current, isFeatured: event.target.value === "true" }))
            }
            value={String(form.isFeatured)}
          >
            <option value="false">{t("content.values.no")}</option>
            <option value="true">{t("content.values.yes")}</option>
          </SelectInput>
        </Field>
        <Field label={t("content.blog.fields.featuredOrder")}>
          <TextInput
            min={0}
            onChange={(event) =>
              setForm((current) => ({ ...current, featuredOrder: event.target.value }))
            }
            type="number"
            value={form.featuredOrder}
          />
        </Field>
        <Field label={t("content.blog.fields.indexing")}>
          <SelectInput
            onChange={(event) =>
              setForm((current) => ({ ...current, indexable: event.target.value === "true" }))
            }
            value={String(form.indexable)}
          >
            <option value="true">{formatAdminDomainLabel("searchIndex.INDEXABLE", i18n)}</option>
            <option value="false">{formatAdminDomainLabel("searchIndex.NO_INDEX", i18n)}</option>
          </SelectInput>
        </Field>
      </div>
      <Field label={t("content.blog.fields.tags")}>
        <div className="row" role="group" aria-label={t("content.blog.tags.group")}>
          {tags.map((tag) => (
            <label key={tag.id}>
              <input
                checked={form.tagIds.includes(tag.id)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    tagIds: event.target.checked
                      ? [...current.tagIds, tag.id]
                      : current.tagIds.filter((id) => id !== tag.id)
                  }))
                }
                type="checkbox"
              />{" "}
              {locale === "ar" ? `${tag.nameAr} / ${tag.nameEn}` : `${tag.nameEn} / ${tag.nameAr}`}
            </label>
          ))}
        </div>
      </Field>
    </>
  );
}
