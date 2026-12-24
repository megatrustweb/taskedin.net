import { SortableItemCards } from "../../../../components/widgets/sortable-item-cards";
import { useContext, useState } from "react";
import { CompositionMediaContext } from "../../composition-editor/composition-media";
import { ArticleWorkspace, ArticleWorkspaceContext } from "./article-workspace";
import { ConfirmationDialog } from "../../../../components/confirmation-dialog";
import { useAdminDialog } from "../../../../components/admin-dialog";

import { LocalizedField } from "../../../../components/localized-field";
import { useFieldLanguage } from "../../../../components/preview-field-language";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { issueMessage } from "../issue-fields";
import { managedTextInputHintForField, sectionTextRows } from "../field-helpers";
import type { WidgetEditorProps } from "../types";
import {
  articleAsset,
  figureLimit,
  figureAssets,
  insertRows,
  mediaCount,
  moveFigure,
  readArticleBody,
  removeFigure,
  replaceRow,
  reuseFigureImage,
  updateFigure,
  type ArticleBody
} from "./article-body";
import { useArticleImagePicker } from "./article-image";
import { ArticleRow } from "./article-row";
import { ArticleRichTextEditor } from "./article-rich-text-editor";
import styles from "./article-editor.module.css";

type ImageTarget =
  | { index: number; position: number | readonly [string, string] }
  | { row: number; slot: number };

export function ArticleBodyEditor({ widget, value, issues = [], onChange }: WidgetEditorProps) {
  const guide = widget.rendererKey === "feature_guide";
  const translator = useAdminI18n();
  const { t, locale } = translator;
  const [language, setLanguage] = useFieldLanguage(locale);
  const [removing, setRemoving] = useState<number | null>(null);
  const { dialogRef } = useAdminDialog({
    open: removing !== null,
    onClose: () => setRemoving(null)
  });
  const key = language === "ar" ? "contentAr" : "contentEn";
  const content = value[key];
  const otherKey = language === "ar" ? "contentEn" : "contentAr";
  const otherBody = readArticleBody(value[otherKey]);
  const { media } = useContext(CompositionMediaContext);
  function otherAsset(id: string) {
    const file = media.find((item) => item.id === id);
    return file ? articleAsset(file, language === "ar" ? "en" : "ar") : undefined;
  }
  const otherAtLimit = mediaCount(otherBody) >= figureLimit;
  const body = readArticleBody(content);
  const remaining = figureLimit - mediaCount(body);
  const atLimit = remaining <= 0;
  const [adding, setAdding] = useState(false);
  const picker = useArticleImagePicker<ImageTarget>(
    (target, images) => {
      const selection = images.map((image) => articleAsset(image, language));
      if ("row" in target) {
        const assets = figureAssets(body.figures[target.row]);
        assets[target.slot] = selection[0];
        change(replaceRow(body, target.row, assets));
        return;
      }
      setAdding(true);
      change(insertRows(body, target.index, target.position, selection));
    },
    { multiple: (target) => "index" in target, remaining }
  );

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
        richTextEditor={ArticleRichTextEditor}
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
          at: (position) => picker.open({ index, position })
        }}
      />
    );
  }

  const fields = (
    <>
      <LocalizedField
        id="widget-heading"
        kind="textarea"
        rows={sectionTextRows("heading")}
        hint={managedTextInputHintForField("heading", "textarea", translator)}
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
        <ArticleFigures
          labels={{ title: t("widgets.article.rows"), item: t("widgets.article.row") }}
          expandAllInitially={adding}
          items={body.figures.map((item, index) => ({
            id: language + "-row-" + index,
            index,
            figure: item
          }))}
          titleFor={({ figure }) =>
            figure.caption ||
            figure.alt ||
            t("widgets.article.mediaCount", { count: figureAssets(figure).length })
          }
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
            return (
              <div className="stack">
                <ArticleRow
                  index={index}
                  figure={item}
                  language={language}
                  issues={issues}
                  atLimit={atLimit}
                  other={otherBody.figures[index]}
                  otherAtLimit={otherAtLimit}
                  pick={(slot) => picker.open({ row: index, slot })}
                  change={(assets) => change(replaceRow(body, index, assets))}
                  share={(slot, mediaId) =>
                    onChange({
                      ...value,
                      [otherKey]: {
                        ...value[otherKey],
                        figures: reuseFigureImage(
                          otherBody,
                          index,
                          mediaId,
                          slot,
                          otherAsset(mediaId)
                        ).figures
                      }
                    })
                  }
                  addNext={() => picker.open({ index: index + 1, position: 0 })}
                />
                <div className={styles.continuation}>{textEditor(index + 1, item.html ?? "")}</div>
              </div>
            );
          }}
        </ArticleFigures>
      ) : null}
      {picker.dialog}
      {removing !== null && (
        <ConfirmationDialog
          dialogRef={dialogRef}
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
  return (
    <ArticleWorkspace
      guide={guide}
      key={widget.id}
      scope={widget.id}
      language={language}
      figures={body.figures.length}
      confirming={removing !== null}
    >
      {fields}
    </ArticleWorkspace>
  );
}

function ArticleFigures<T extends { id: string }>(
  props: Parameters<typeof SortableItemCards<T>>[0]
) {
  const workspace = useContext(ArticleWorkspaceContext);
  return (
    <SortableItemCards
      {...props}
      expandAllInitially={workspace?.expanded || props.expandAllInitially}
    />
  );
}
