import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { editorialDefaults } from "../../pages/editorial-paths";
import { SavedTemplatePreview } from "../layout-controls";
import { ConfiguredField } from "../families/base-fields";
import { collectionSectionConfigs } from "../families/collection-fields";
import type { WidgetEditorProps } from "../types";
import { ArticleBodyEditor } from "./article-body-editor";
import { ArticleCover } from "./article-image";
import styles from "./article-editor.module.css";

function ArticlePreviewLink({ widget }: Pick<WidgetEditorProps, "widget">) {
  const { t } = useAdminI18n();
  if (
    widget.pagePurpose !== "BLOG_POST" ||
    (widget.ownerKind !== "block" && widget.ownerKind !== "template")
  )
    return null;
  return (
    <>
      <p className={styles.hint}>{t("widgets.article.sampleMetadata")}</p>
      {widget.ownerKind === "block" && (
        <SavedTemplatePreview purpose="BLOG_POST" templateKey={editorialDefaults.blogs.template} />
      )}
    </>
  );
}

export function BlogHeroEditor(props: WidgetEditorProps) {
  const { t, locale } = useAdminI18n();
  return (
    <div className="stack">
      <strong>{t("widgets.article.hero")}</strong>
      {props.activeTab === "advanced" ? (
        <ConfiguredField
          {...props}
          field={{
            key: "showBreadcrumbs",
            label: "Show breadcrumbs",
            kind: "boolean",
            defaultValue: true,
            target: "config"
          }}
        />
      ) : (
        <>
          <p className={styles.hint}>{t("widgets.article.inherit")}</p>
          <ArticlePreviewLink widget={props.widget} />
          <ConfiguredField
            {...props}
            initialLanguage={locale}
            field={{ key: "titleOverride", label: "Header title", kind: "textarea", max: 500 }}
          />
          <ConfiguredField
            {...props}
            initialLanguage={locale}
            field={{
              key: "descriptionOverride",
              label: "Header introduction",
              kind: "formattedText",
              max: 5000
            }}
          />
          <ArticleCover {...props} configKey="mediaId" label={t("widgets.article.cover")} />
          <p className={styles.hint}>{t("widgets.article.metadata")}</p>
        </>
      )}
    </div>
  );
}

export function BlogArticleEditor(props: WidgetEditorProps) {
  const guide = props.widget.rendererKey === "feature_guide";
  const fields = collectionSectionConfigs.blog_post_content.fields;
  const { t, locale } = useAdminI18n();
  if (props.activeTab === "advanced") {
    return (
      <div className="stack">
        <strong>{t("widgets.article.labels")}</strong>
        {fields
          .filter((field) => field.kind === "boolean" && (!guide || field.key !== "showTags"))
          .map((field) => (
            <ConfiguredField key={field.key} field={field} {...props} />
          ))}
        {!guide && (
          <details
            className="page-data-disclosure"
            open={props.issues?.some((issue) =>
              ["config.coverMediaId", "config.author", "config.publishDate"].includes(
                issue.fieldPath ?? ""
              )
            )}
          >
            <summary>
              <strong>{t("widgets.article.fallbacks")}</strong>
            </summary>
            <div className="stack">
              <p className={styles.hint}>{t("widgets.article.fallbackHint")}</p>
              <ArticleCover
                {...props}
                configKey="coverMediaId"
                label={t("widgets.field.coverMediaId")}
              />
              {fields
                .filter((field) => field.target === "config" && field.kind === "text")
                .map((field) => (
                  <ConfiguredField key={field.key} field={field} {...props} />
                ))}
            </div>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      {guide ? (
        <>
          <strong>{t("widgets.config.feature_guide")}</strong>
          {props.widget.ownerKind === "block" ? (
            <SavedTemplatePreview
              purpose="FEATURE_DETAIL"
              templateKey="feature_detail_template_v2"
            />
          ) : null}
        </>
      ) : (
        <ArticlePreviewLink widget={props.widget} />
      )}
      <ArticleBodyEditor {...props} />
      <strong>{t("widgets.article.labels")}</strong>
      <p className={styles.hint}>{t("widgets.article.labelHint")}</p>
      {fields
        .filter((field) => field.target === "content" && field.kind === "text")
        .map((field) => (
          <ConfiguredField key={field.key} field={field} initialLanguage={locale} {...props} />
        ))}
    </div>
  );
}
