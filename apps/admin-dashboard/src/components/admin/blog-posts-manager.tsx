"use client";

import { useEffect, useMemo, useState } from "react";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import type { BlogCategory, BlogPost, BlogTag, CmsPage } from "../../lib/types";
import { BidiIsolate } from "../bidi-isolate";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  LocalizedAdminMessage,
  PageHeading
} from "../ui";
import { BlogPostEditorFields } from "./blog-post-editor-fields";
import {
  blogPostForm,
  blogPostPayload,
  blogPostValidationKey,
  localizedBlogPostValue,
  type BlogPostForm
} from "./blog-post-form";

export {
  blogPostForm,
  blogPostPayload,
  blogPostValidationKey,
  localizedBlogPostValue
} from "./blog-post-form";

export function BlogPostsManager({ initialId }: Readonly<{ initialId?: string }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [items, setItems] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [tags, setTags] = useState<BlogTag[]>([]);
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [editingId, setEditingId] = useState<string | null>(initialId ?? null);
  const [form, setForm] = useState<BlogPostForm>(() => blogPostForm());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(preferredId = editingId) {
    const [nextItems, nextCategories, nextTags, nextPages] = await Promise.all([
      api.blogPosts(),
      api.blogCategories(),
      api.blogTags(),
      api.pageOptions()
    ]);
    setItems(nextItems);
    setCategories(nextCategories);
    setTags(nextTags);
    setPages(nextPages.filter((page) => page.purpose === "BLOG_POST"));
    const selected = preferredId ? nextItems.find((item) => item.id === preferredId) : undefined;
    if (selected) setForm(blogPostForm(selected));
    setIsLoading(false);
  }

  useEffect(() => {
    void load(initialId).catch((loadError: unknown) => {
      setError(localizeAdminError(loadError, i18n, "content.blog.errors.load"));
      setIsLoading(false);
    });
  }, [i18n, initialId]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === editingId) ?? null,
    [editingId, items]
  );

  function startEdit(item: BlogPost) {
    setEditingId(item.id);
    setForm(blogPostForm(item));
    setFeedback(null);
  }

  function startNew() {
    setEditingId(null);
    setForm(blogPostForm());
    setFeedback(null);
  }

  async function save() {
    setError(null);
    setFeedback(null);
    const validationKey = blogPostValidationKey(form);
    if (validationKey) {
      setError(t(validationKey));
      return;
    }
    try {
      const payload = blogPostPayload(form);
      if (editingId) await api.updateContent("blog-posts", editingId, payload);
      else await api.createContent("blog-posts", payload);
      startNew();
      await load(null);
      setFeedback(t("content.blog.feedback.saved"));
    } catch (saveError) {
      setError(localizeAdminError(saveError, i18n, "content.blog.errors.save"));
    }
  }

  if (isLoading) return <LoadingState label={t("content.blog.loading")} />;

  return (
    <>
      <PageHeading description={t("content.blog.description")} title={t("content.blog.title")} />
      {error ? <ErrorState message={error} /> : null}
      {feedback ? (
        <div className="notice success" role="status">
          <LocalizedAdminMessage message={feedback} />
        </div>
      ) : null}
      <section className="panel">
        {items.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("content.blog.table.title")}</th>
                  <th>{t("content.blog.table.category")}</th>
                  <th>{t("content.blog.table.featured")}</th>
                  <th>{t("content.fields.status")}</th>
                  <th>{t("content.blog.table.updated")}</th>
                  <th>{t("content.collection.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <BidiIsolate kind="authored">
                        {localizedBlogPostValue(
                          locale,
                          item.titleAr,
                          item.titleEn,
                          t("content.values.notProvided")
                        )}
                      </BidiIsolate>
                    </td>
                    <td>
                      <BidiIsolate kind="authored">
                        {localizedBlogPostValue(
                          locale,
                          item.category?.nameAr,
                          item.category?.nameEn,
                          t("content.blog.values.uncategorized")
                        )}
                      </BidiIsolate>
                    </td>
                    <td>
                      {item.isFeatured
                        ? `${t("content.values.yes")} · ${i18n.number(item.featuredOrder)}`
                        : t("content.values.no")}
                    </td>
                    <td>
                      <Badge>{formatAdminDomainLabel(`status.${item.status}`, i18n)}</Badge>
                    </td>
                    <td>{i18n.date(item.updatedAt)}</td>
                    <td>
                      <Button onClick={() => startEdit(item)} type="button" variant="secondary">
                        {t("common.actions.edit")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={t("content.blog.empty")} />
        )}
      </section>

      <section className="panel">
        <div className="row between">
          <h2>
            {selectedItem
              ? t("content.blog.editTitle", {
                  title: localizedBlogPostValue(
                    locale,
                    selectedItem.titleAr,
                    selectedItem.titleEn,
                    t("content.values.notProvided")
                  )
                })
              : t("content.blog.newTitle")}
          </h2>
          {editingId ? (
            <Button onClick={startNew} type="button" variant="secondary">
              {t("content.blog.actions.new")}
            </Button>
          ) : null}
        </div>
        <BlogPostEditorFields
          categories={categories}
          form={form}
          pages={pages}
          setForm={setForm}
          tags={tags}
        />
        <div className="actions">
          <Button onClick={() => void save()} type="button">
            {t("content.blog.actions.save")}
          </Button>
        </div>
      </section>
    </>
  );
}
