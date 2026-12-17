"use client";

import { useEffect, useImperativeHandle, useState, type FormEvent, type Ref } from "react";
import { blogSettingsPayload } from "./private-preview";
import { blogPostForm, type BlogPostForm } from "../../../components/admin/blog-post-form";
import { LocalizedField } from "../../../components/localized-field";
import { MediaPicker } from "../../../components/media/media-picker";
import { Button, ErrorState, Field, LoadingState, TextInput } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { BlogCategory, BlogPost, BlogTag, CmsPage } from "../../../lib/types";
import { compositionImageCategories } from "../composition-editor/composition-media";
import { BlogSchedulePanel } from "./blog-schedule-panel";
import { EditorialCategoryField, EditorialTagFields } from "./editorial-taxonomy-fields";

type BlogSettings = { post: BlogPost | null; categories: BlogCategory[]; tags: BlogTag[] };

export function BlogPageSettings({
  draftRef,
  blocked,
  page,
  refreshPage,
  onDirtyChange,
  onScheduleDirtyChange
}: Readonly<{
  draftRef?: Ref<BlogPostForm | null>;
  blocked: boolean;
  page: CmsPage;
  refreshPage: () => Promise<CmsPage>;
  onDirtyChange: (dirty: boolean) => void;
  onScheduleDirtyChange: (dirty: boolean) => void;
}>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [data, setData] = useState<BlogSettings>();
  const [loadError, setLoadError] = useState<unknown>();
  const [form, setForm] = useState(() => blogPostForm());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const canEdit = ["pages.write", "blog.write"].every((key) => hasPermission(staff, key));
  const canSchedule = ["pages.publish", "blog.publish"].every((key) => hasPermission(staff, key));
  const dirty = Boolean(data) && JSON.stringify(blogPostForm(data?.post)) !== JSON.stringify(form);
  useImperativeHandle<BlogPostForm | null, BlogPostForm | null>(
    draftRef,
    () => (dirty ? form : null),
    [dirty, form]
  );

  useEffect(() => {
    let active = true;
    void Promise.all([api.blogPageSettings(page.id), api.blogCategories(), api.blogTags()])
      .then(([{ post }, categories, tags]) => {
        if (!active) return;
        setData({ post, categories, tags });
        setForm(blogPostForm(post));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error);
      });
    return () => {
      active = false;
    };
  }, [api, page.id]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !canEdit || busy) return;
    setBusy(true);
    setError(undefined);
    setSaved(false);
    try {
      const post = await api.editBlogPageTaxonomy(
        page.id,
        blogSettingsPayload(form, page.version ?? 1)
      );
      setData({ ...data, post });
      setForm(blogPostForm(post));
      await refreshPage();
      setSaved(true);
    } catch (error: unknown) {
      setError(localizeAdminError(error, i18n, "content.editorial.saveError"));
    } finally {
      setBusy(false);
    }
  }

  if (!data)
    return loadError ? (
      <ErrorState message={localizeAdminError(loadError, i18n, "content.editorial.loadError")} />
    ) : (
      <LoadingState label={t("common.actions.working")} />
    );

  return (
    <>
      <form className="panel stack" onSubmit={(event) => void save(event)}>
        <h2>{t("content.editorial.blogSettings")}</h2>
        {!data.post && <p className="notice">{t("content.editorial.linkBlogRecord")}</p>}
        {error && <ErrorState message={error} />}
        <fieldset className="form-section" disabled={!canEdit || busy}>
          <EditorialCategoryField
            categories={data.categories}
            categoryId={form.categoryId}
            onChange={(categoryId) => setForm({ ...form, categoryId })}
          />
          <EditorialTagFields
            tags={data.tags}
            selected={form.tagIds}
            onChange={(tagIds) => setForm({ ...form, tagIds })}
          />
          <BlogListingFields form={form} onChange={setForm} />
        </fieldset>
        {saved && (
          <p className="notice success" role="status">
            {t("content.editorial.saved")}
          </p>
        )}
        {canEdit && (
          <div className="actions">
            <Button type="submit" disabled={busy || (Boolean(data.post) && !dirty)}>
              {t(busy ? "common.actions.working" : "content.editorial.saveSettings")}
            </Button>
          </div>
        )}
      </form>
      {data.post && page.status === "DRAFT" && canSchedule && (
        <BlogSchedulePanel
          key={page.scheduledAt ?? "unscheduled"}
          page={page}
          postId={data.post.id}
          blocked={blocked || dirty || busy}
          refreshPage={refreshPage}
          onDirtyChange={onScheduleDirtyChange}
        />
      )}
    </>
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
    <details className="page-data-disclosure">
      <summary>
        <strong>{t("content.editorial.blogListing")}</strong>
      </summary>
      <div className="grid cols-2">
        {(["excerpt", "ctaLabel", "authorName"] as const).map((field) => (
          <LocalizedField
            key={field}
            initialLanguage={locale}
            label={t(`content.blog.fields.${field}`)}
            kind={field === "excerpt" ? "formattedText" : "text"}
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
        <MediaPicker
          allowedCategories={compositionImageCategories}
          label={t("content.blog.fields.cover")}
          value={form.coverMediaId}
          onChange={(coverMediaId) => onChange({ ...form, coverMediaId })}
        />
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
    </details>
  );
}
