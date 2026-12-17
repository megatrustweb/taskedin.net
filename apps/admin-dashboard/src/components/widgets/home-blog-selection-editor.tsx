"use client";

import { ImageOff } from "lucide-react";
import { SortableItemCards } from "./sortable-item-cards";
import { useEffect, useMemo, useState } from "react";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { useAuth } from "../../lib/auth-context";
import type { BlogPost, MediaFile } from "../../lib/types";
import { MediaThumbnail } from "../media/media-thumbnail";
import { Badge, Field, LocalizedAdminMessage, SelectInput } from "../ui";
import { normalizeSelectedBlogPostIds, toggleSelectedBlogPost } from "./home-blog-selection-state";

function rawSelectedIds(value: WidgetEditorValue) {
  return Array.isArray(value.config.selectedBlogPostIds) ? value.config.selectedBlogPostIds : [];
}

export function HomeBlogSelectionEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, number, t } = translator;
  const { api } = useAuth();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([api.blogPosts(), api.mediaOptions()])
      .then(([postRecords, mediaRecords]) => {
        if (!active) return;
        setPosts(postRecords);
        setMedia(mediaRecords);
        setIsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        void loadError;
        setError(t("widgets.homeBlog.error"));
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, t]);

  const postTitle = (post: BlogPost) =>
    (locale === "ar"
      ? post.titleAr.trim() || post.titleEn.trim()
      : post.titleEn.trim() || post.titleAr.trim()) || t("widgets.homeBlog.untitled");

  const mediaById = useMemo(() => new Map(media.map((item) => [item.id, item])), [media]);
  const selectedIds = normalizeSelectedBlogPostIds(rawSelectedIds(value), posts);
  const selectedPosts = selectedIds.flatMap((id) => {
    const post = posts.find((candidate) => candidate.id === id);
    return post ? [post] : [];
  });
  const selectablePosts = posts.filter(
    (post) => post.status === "PUBLISHED" && !selectedIds.includes(post.id)
  );
  const commit = (nextIds: readonly string[]) =>
    onChange({
      ...value,
      config: { ...value.config, selectedBlogPostIds: [...nextIds].slice(0, 3) }
    });

  return (
    <section aria-label={t("widgets.homeBlog.title")} className="home-blog-selector">
      <div className="home-blog-selector__heading">
        <div>
          <strong>{t("widgets.homeBlog.title")}</strong>
          <p className="muted">{t("widgets.homeBlog.description")}</p>
        </div>
        <Badge tone={selectedIds.length === 3 ? "green" : "orange"}>
          {t("widgets.homeBlog.selectedCount", { count: number(selectedIds.length) })}
        </Badge>
      </div>

      {isLoading ? <p className="muted">{t("widgets.homeBlog.loading")}</p> : null}
      {error ? (
        <p className="notice">
          <LocalizedAdminMessage message={error} />
        </p>
      ) : null}

      {selectedPosts.length > 0 ? (
        <SortableItemCards
          items={selectedPosts.map(({ id }) => ({ id }))}
          labels={{ title: t("widgets.homeBlog.selectedAria"), item: t("common.cards.post") }}
          commit={(next) => commit(next.map((row) => row.id))}
          titleFor={(_, index) => postTitle(selectedPosts[index]!)}
        >
          {(_, index) => {
            const post = selectedPosts[index]!;
            const cover = post.coverMediaId ? mediaById.get(post.coverMediaId) : undefined;
            return (
              <article className="home-blog-selector__card" key={post.id}>
                <div className="home-blog-selector__media">
                  {cover ? (
                    <MediaThumbnail item={cover} size="grid" />
                  ) : (
                    <span className="home-blog-selector__media-empty">
                      <ImageOff aria-hidden size={28} />
                      <small>{t("widgets.homeBlog.noCover")}</small>
                    </span>
                  )}
                  <span className="home-blog-selector__order">{number(index + 1)}</span>
                </div>
                <div className="home-blog-selector__copy">
                  <div className="row between">
                    <Badge tone={post.status === "PUBLISHED" ? "green" : "orange"}>
                      {formatAdminDomainLabel(
                        `status.${post.status}` as AdminDomainLabel,
                        translator
                      )}
                    </Badge>
                    {post.category ? (
                      <small className="muted">
                        {locale === "ar"
                          ? post.category.nameAr || post.category.nameEn
                          : post.category.nameEn || post.category.nameAr}
                      </small>
                    ) : null}
                  </div>
                  <strong>{postTitle(post)}</strong>
                  {(locale === "ar" ? post.titleEn : post.titleAr).trim() ? (
                    <span dir={locale === "ar" ? "ltr" : "rtl"}>
                      {locale === "ar" ? post.titleEn : post.titleAr}
                    </span>
                  ) : null}
                  {post.excerptEn || post.excerptAr ? (
                    <p className="muted">
                      {locale === "ar"
                        ? post.excerptAr || post.excerptEn
                        : post.excerptEn || post.excerptAr}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          }}
        </SortableItemCards>
      ) : !isLoading ? (
        <p className="home-blog-selector__empty">{t("widgets.homeBlog.empty")}</p>
      ) : null}

      {selectablePosts.length > 0 && selectedIds.length < 3 ? (
        <Field label={t("widgets.homeBlog.add")}>
          <SelectInput
            aria-label={t("widgets.homeBlog.add")}
            onChange={(event) => {
              if (!event.target.value) return;
              commit(toggleSelectedBlogPost(selectedIds, event.target.value));
              event.target.value = "";
            }}
            value=""
          >
            <option value="">{t("widgets.homeBlog.selectPlaceholder")}</option>
            {selectablePosts.map((post) => (
              <option key={post.id} value={post.id}>
                {postTitle(post)}
              </option>
            ))}
          </SelectInput>
        </Field>
      ) : null}

      {!isLoading && posts.length === 0 ? (
        <p className="muted">{t("widgets.homeBlog.noPosts")}</p>
      ) : null}
      {selectedPosts.some((post) => post.status !== "PUBLISHED") ? (
        <p className="notice">{t("widgets.homeBlog.unpublished")}</p>
      ) : null}
    </section>
  );
}
