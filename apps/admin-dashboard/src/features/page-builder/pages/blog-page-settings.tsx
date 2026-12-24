"use client";

import { FileText, Tags } from "lucide-react";
import { useEffect, useImperativeHandle, useState, type Ref } from "react";
import type { WorkingCopy } from "../editorial-draft";
import { blogPostForm, type BlogPostForm } from "../../../components/admin/blog-post-form";
import { BlogPublicationField } from "../../../components/admin/blog-publication-field";
import { LocalizedField } from "../../../components/localized-field";
import { MediaPicker } from "../../../components/media/media-picker";
import { ErrorState, Field, LoadingState, TextInput } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { BlogCategory, BlogPost, BlogTag, CmsPage } from "../../../lib/types";
import { compositionImageCategories } from "../composition-editor/composition-media";
import { BlogSchedulePanel } from "./blog-schedule-panel";
import { blogListingForm } from "./private-preview";
import { EditorPanel } from "../../../components/editor-panel";
import { BlogTaxonomyFields } from "./blog-taxonomy-fields";
import styles from "./blog-page-settings.module.css";

type BlogSettings = { post: BlogPost | null; categories: BlogCategory[]; tags: BlogTag[] };

export function BlogPageSettings({
  copy,
  draftRef,
  blocked,
  page,
  refreshPage,
  onDirtyChange
}: Readonly<{
  copy: WorkingCopy;
  draftRef?: Ref<BlogPostForm | null>;
  blocked: boolean;
  page: CmsPage;
  refreshPage: () => Promise<CmsPage>;
  onDirtyChange: (dirty: boolean) => void;
}>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [data, setData] = useState<BlogSettings>();
  const [loadError, setLoadError] = useState<unknown>();
  const [form, setForm] = useState(() => blogPostForm());
  const [baseline, setBaseline] = useState(() => blogPostForm());
  const canEdit = ["pages.write", "blog.write"].every((key) => hasPermission(staff, key));
  const canCancel = ["pages.publish", "blog.publish"].every((key) => hasPermission(staff, key));
  const dirty = Boolean(data) && JSON.stringify(baseline) !== JSON.stringify(form);
  useImperativeHandle<BlogPostForm | null, BlogPostForm | null>(
    draftRef,
    () => (data && (dirty || copy.payload?.blog) ? form : null),
    [data, dirty, form, copy]
  );

  useEffect(() => {
    let active = true;
    void Promise.all([api.blogPageSettings(page.id), api.blogCategories(), api.blogTags()])
      .then(([{ post }, categories, tags]) => {
        if (!active) return;
        setData({ post, categories, tags });
        const initial = blogListingForm(post, copy.payload?.blog);
        setForm(initial);
        setBaseline(initial);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error);
      });
    return () => {
      active = false;
    };
  }, [api, page.id, copy]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  if (!data)
    return loadError ? (
      <ErrorState message={localizeAdminError(loadError, i18n, "content.editorial.loadError")} />
    ) : (
      <LoadingState label={t("common.actions.working")} />
    );

  return (
    <>
      <div className={styles.settings}>
        {!data.post && <p className="notice">{t("content.editorial.linkBlogRecord")}</p>}

        <BlogSettingsPanels
          categories={data.categories}
          tags={data.tags}
          disabled={!canEdit}
          form={form}
          onChange={setForm}
        />
      </div>
      {data.post && page.status === "DRAFT" && page.scheduledAt && canCancel && (
        <BlogSchedulePanel
          key={page.scheduledAt}
          page={page}
          postId={data.post.id}
          blocked={blocked || dirty}
          refreshPage={refreshPage}
        />
      )}
    </>
  );
}

export function BlogSettingsPanels({
  categories,
  tags,
  form,
  onChange,
  disabled = false
}: Readonly<{
  categories: BlogCategory[];
  tags: BlogTag[];
  form: BlogPostForm;
  onChange: (form: BlogPostForm) => void;
  disabled?: boolean;
}>) {
  const { t } = useAdminI18n();
  return (
    <div className={styles.panels}>
      <section className={styles.panel} aria-label={t("content.editorial.blogListing")}>
        <EditorPanel
          id="page-details-form-blog-panel"
          title={t("content.editorial.blogListing")}
          icon={FileText}
        >
          <fieldset className={styles.fields} disabled={disabled}>
            <BlogListingFields form={form} onChange={onChange} />
          </fieldset>
        </EditorPanel>
      </section>
      <section className={styles.panel} aria-label={t("content.editorial.blogSettings")}>
        <EditorPanel title={t("content.editorial.blogSettings")} icon={Tags}>
          <BlogTaxonomyFields
            categories={categories}
            tags={tags}
            categoryId={form.categoryId}
            selected={form.tagIds}
            disabled={disabled}
            onCategoryChange={(categoryId) => onChange({ ...form, categoryId })}
            onTagsChange={(tagIds) => onChange({ ...form, tagIds })}
          />
        </EditorPanel>
      </section>
    </div>
  );
}

function BlogListingFields({
  form,
  onChange
}: Readonly<{
  form: BlogPostForm;
  onChange: (form: BlogPostForm) => void;
}>) {
  const { t, locale } = useAdminI18n();
  return (
    <>
      <div className={styles.intro}>
        <LocalizedField
          initialLanguage={locale}
          label={t("content.blog.fields.excerpt")}
          kind="formattedText"
          maxLength={4000}
          value={{ ar: form.excerptAr, en: form.excerptEn }}
          onChange={(language, value) =>
            onChange({ ...form, [language === "ar" ? "excerptAr" : "excerptEn"]: value })
          }
        />
        <MediaPicker
          allowedCategories={compositionImageCategories}
          label={t("content.blog.fields.cover")}
          recommendedSize="1200 × 900"
          value={form.coverMediaId}
          onChange={(coverMediaId) => onChange({ ...form, coverMediaId })}
        />
      </div>
      <div className={styles.paired}>
        {(["authorName", "ctaLabel"] as const).map((field) => (
          <LocalizedField
            key={field}
            initialLanguage={locale}
            label={t(`content.blog.fields.${field}`)}
            value={{ ar: form[`${field}Ar`], en: form[`${field}En`] }}
            onChange={(locale, value) =>
              onChange({ ...form, [field + (locale === "ar" ? "Ar" : "En")]: value })
            }
          />
        ))}
        {(["Ar", "En"] as const).map((locale) => {
          const field = locale === "Ar" ? "readingTimeMinutesAr" : "readingTimeMinutesEn";
          return (
            <Field
              key={field}
              htmlFor={field}
              label={t(`content.blog.fields.readingTime${locale}`)}
            >
              <TextInput
                id={field}
                type="number"
                min={1}
                max={999}
                value={form[field]}
                onChange={(event) => onChange({ ...form, [field]: event.target.value })}
              />
            </Field>
          );
        })}
      </div>
      <BlogPublicationField
        form={form}
        formId="page-details-form"
        onChange={(publishedAt) => onChange({ ...form, publishedAt })}
      />
      <div className={styles.featured}>
        <label className="row">
          <input
            type="checkbox"
            checked={form.isFeatured}
            onChange={(event) => onChange({ ...form, isFeatured: event.target.checked })}
          />
          {t("content.blog.fields.featured")}
        </label>
        {form.isFeatured && (
          <Field htmlFor="featured-order" label={t("content.blog.fields.featuredOrder")}>
            <TextInput
              id="featured-order"
              type="number"
              min={0}
              max={9999}
              value={form.featuredOrder}
              onChange={(event) => onChange({ ...form, featuredOrder: event.target.value })}
            />
          </Field>
        )}
      </div>
    </>
  );
}
