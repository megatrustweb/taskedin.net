import { SortableItemCards } from "../../../../components/widgets/sortable-item-cards";
import { useState } from "react";
import { ConfirmationDialog } from "../../../../components/confirmation-dialog";

import {
  LocalizedField,
  type LocalizedFieldLanguage
} from "../../../../components/localized-field";
import { Field, TextInput } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { issueMessage } from "../issue-fields";
import type { WidgetEditorProps } from "../types";
import {
  figureLimit,
  insertFigure,
  moveFigure,
  readArticleBody,
  removeFigure,
  updateFigure,
  type ArticleBody
} from "./article-body";
import { ArticleImage, useArticleImagePicker } from "./article-image";
import styles from "./article-editor.module.css";

type ImageTarget = { index: number; offset: number } | { replace: number };

export function ArticleBodyEditor({ widget, value, issues = [], onChange }: WidgetEditorProps) {
  const guide = widget.rendererKey === "feature_guide";
  const { t, locale } = useAdminI18n();
  const [language, setLanguage] = useState<LocalizedFieldLanguage>(locale);
  const [removing, setRemoving] = useState<number | null>(null);
  const key = language === "ar" ? "contentAr" : "contentEn";
  const content = value[key];
  const body = readArticleBody(content);
  const atLimit = body.figures.length >= figureLimit;
  const picker = useArticleImagePicker<ImageTarget>((target, image) => {
    change(
      "replace" in target
        ? updateFigure(body, target.replace, { mediaId: image.id })
        : insertFigure(body, target.index, target.offset, image.id)
    );
  });

  function change(next: ArticleBody) {
    onChange({ ...value, [key]: { ...content, ...next } });
  }

  function textEditor(index: number, text: string) {
    const path = index === 0 ? "html" : "figures." + (index - 1) + ".html";
    function message(prefix: string) {
      return (
        issueMessage(issues, prefix + "." + path) ??
        (index === 0 ? issueMessage(issues, prefix + ".figures") : undefined)
      );
    }
    return (
      <LocalizedField
        id={index === 0 ? "widget-html" : "widget-figure-html-" + index}
        kind="richText"
        errors={{ ar: message("contentAr"), en: message("contentEn") }}
        label={
          index === 0
            ? t(guide ? "widgets.guide.body" : "widgets.article.body")
            : t("widgets.article.afterImage", { number: index })
        }
        language={language}
        onLanguageChange={setLanguage}
        value={{ ar: language === "ar" ? text : "", en: language === "en" ? text : "" }}
        onChange={(_, html) =>
          change(index === 0 ? { ...body, html } : updateFigure(body, index - 1, { html }))
        }
        insertImage={{
          label: t("widgets.article.insert"),
          disabled: atLimit,
          at: (offset) => picker.open({ index, offset })
        }}
      />
    );
  }

  return (
    <>
      <LocalizedField
        id="widget-heading"
        language={language}
        onLanguageChange={setLanguage}
        label={t(guide ? "widgets.guide.bodyHeading" : "widgets.article.bodyHeading")}
        maxLength={500}
        value={{
          ar: String(value.contentAr.heading || value.contentAr.title || ""),
          en: String(value.contentEn.heading || value.contentEn.title || "")
        }}
        errors={{
          ar: issueMessage(issues, "contentAr.heading"),
          en: issueMessage(issues, "contentEn.heading")
        }}
        onChange={(_, heading) => {
          const next = {
            ...content,
            heading,
            ...(!heading && Object.hasOwn(content, "title") && { title: "" })
          };
          onChange({ ...value, [key]: next });
        }}
      />
      <p className={styles.hint}>
        {t(guide ? "widgets.guide.bodyHint" : "widgets.article.bodyHint")}{" "}
        {t("common.mediaSize", { size: "1440 × 900" })}
      </p>
      {textEditor(0, body.html)}
      {atLimit && (
        <small role="status">{t("widgets.article.imageLimit", { limit: figureLimit })}</small>
      )}
      {body.figures.length > 0 ? (
        <SortableItemCards
          labels={{ title: t("common.cards.images"), item: t("common.cards.image") }}
          items={body.figures.map((item, index) => ({
            id: language + "-" + item.mediaId + "-" + index,
            index,
            figure: item
          }))}
          titleFor={({ index }) => body.figures[index]?.caption || body.figures[index]?.alt}
          onRemove={(_, index) => setRemoving(index)}
          move={(items, from, to) =>
            moveFigure(body, from, to).figures.map((item, index) => ({
              ...items[index],
              figure: item
            }))
          }
          commit={(rows) => change({ ...body, figures: rows.map((row) => row.figure) })}
        >
          {({ index }) => {
            const item = body.figures[index];
            const label = t("widgets.article.image", { number: index + 1 });
            return (
              <div className="stack" key={language + "-" + item.mediaId + "-" + index}>
                <div role="group" aria-label={label} className={styles.figure}>
                  <ArticleImage
                    label={label}
                    mediaId={item.mediaId}
                    onReplace={() => picker.open({ replace: index })}
                  />
                  {(["alt", "caption"] as const).map((field) => {
                    const id = "article-image-" + index + "-" + field;
                    const error = issueMessage(issues, key + ".figures." + index + "." + field);
                    return (
                      <Field
                        key={field}
                        htmlFor={id}
                        error={error}
                        label={t(
                          field === "alt" ? "media.metadata.altText" : "media.metadata.caption"
                        )}
                      >
                        <TextInput
                          id={id}
                          dir={language === "ar" ? "rtl" : "ltr"}
                          lang={language}
                          maxLength={field === "alt" ? 500 : 1000}
                          value={item[field] ?? ""}
                          onChange={(event) =>
                            change(updateFigure(body, index, { [field]: event.target.value }))
                          }
                        />
                      </Field>
                    );
                  })}
                </div>
                <div className={styles.continuation}>{textEditor(index + 1, item.html ?? "")}</div>
              </div>
            );
          }}
        </SortableItemCards>
      ) : null}
      {picker.dialog}
      {removing !== null && (
        <ConfirmationDialog
          title={t("widgets.actions.removeNamed", {
            name: t("widgets.article.image", { number: removing + 1 })
          })}
          description={t("widgets.article.removeDetail")}
          confirmLabel={t("widgets.article.remove")}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            change(removeFigure(body, removing));
            setRemoving(null);
          }}
        />
      )}
    </>
  );
}
