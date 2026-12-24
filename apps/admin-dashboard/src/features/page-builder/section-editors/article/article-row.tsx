import { articleRowSize } from "@taskedin/shared-types-validation";
import { ArrowLeft, ArrowRight, Columns2, Rows2 } from "lucide-react";
import { TableIconButton } from "../../../../components/data-table/admin-data-table";
import { Button, Field, TextInput } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { issueMessage } from "../issue-fields";
import type { WidgetEditorProps } from "../types";
import { figureAssets, type ArticleAsset, type ArticleFigure } from "./article-body";
import { ArticleImage } from "./article-image";
import styles from "./article-editor.module.css";

type Props = Pick<WidgetEditorProps, "issues"> & {
  figure: ArticleFigure;
  other?: ArticleFigure;
  language: "ar" | "en";
  index: number;
  atLimit: boolean;
  otherAtLimit: boolean;
  pick: (slot: number) => void;
  change: (assets: ArticleAsset[]) => void;
  share: (slot: number, mediaId: string) => void;
  addNext: () => void;
};

export function ArticleRow({
  figure,
  other,
  language,
  index,
  issues = [],
  atLimit,
  otherAtLimit,
  pick,
  change,
  share,
  addNext
}: Readonly<Props>) {
  const { t, number, direction } = useAdminI18n();
  const Previous = direction === "rtl" ? ArrowRight : ArrowLeft;
  const Next = direction === "rtl" ? ArrowLeft : ArrowRight;
  const assets = figureAssets(figure);
  const otherAssets = other ? figureAssets(other) : [];
  const otherLanguage = t(
    language === "ar" ? "common.localized.language.english" : "common.localized.language.arabic"
  );
  const base = (language === "ar" ? "contentAr" : "contentEn") + ".figures." + index;
  function move(slot: number, to: number) {
    const next = assets.slice();
    next.splice(to, 0, ...next.splice(slot, 1));
    change(next);
  }
  return (
    <div className={styles.figure}>
      <div className={styles.figureHeader}>
        <strong>{t("widgets.article.image", { number: number(index + 1) })}</strong>
        <span dir="ltr">
          {number(assets.length)} / {number(articleRowSize)}
        </span>
      </div>
      <div className={styles.assets}>
        {assets.map((asset, slot) => {
          const label = t("widgets.article.asset", { number: number(slot + 1) });
          const path = base + (slot ? ".companions." + (slot - 1) : "");
          const error = issueMessage(issues, path + ".mediaId");
          const shared = otherAssets[slot]?.mediaId === asset.mediaId;
          const target = otherAssets[slot];
          return (
            <div role="group" aria-label={label} className={styles.asset} key={index + "-" + slot}>
              {assets.length > 1 && (
                <div className={styles.figureHeader}>
                  <strong>{label}</strong>
                  <div className={styles.actions}>
                    <TableIconButton
                      disabled={slot === 0}
                      icon={<Previous size={15} aria-hidden />}
                      label={t("widgets.article.earlier", { number: slot + 1 })}
                      onClick={() => move(slot, slot - 1)}
                    />
                    <TableIconButton
                      disabled={slot === assets.length - 1}
                      icon={<Next size={15} aria-hidden />}
                      label={t("widgets.article.later", { number: slot + 1 })}
                      onClick={() => move(slot, slot + 1)}
                    />
                  </div>
                </div>
              )}
              <ArticleImage
                mediaId={asset.mediaId}
                label={label}
                onReplace={() => pick(slot)}
                onRemove={
                  assets.length > 1 ? () => change(assets.filter((_, i) => i !== slot)) : undefined
                }
              />
              {error && <span className="field-error">{error}</span>}
              {(["alt", "caption"] as const).map((field) => {
                const id = "article-image-" + index + "-" + (slot ? slot + "-" : "") + field;
                return (
                  <Field
                    key={field}
                    htmlFor={id}
                    error={issueMessage(issues, path + "." + field)}
                    label={t(field === "alt" ? "media.metadata.altText" : "media.metadata.caption")}
                  >
                    <TextInput
                      id={id}
                      dir={language === "ar" ? "rtl" : "ltr"}
                      lang={language}
                      maxLength={field === "alt" ? 500 : 1000}
                      value={asset[field] ?? ""}
                      onChange={(event) =>
                        change(
                          assets.map((entry, i) =>
                            i === slot ? { ...entry, [field]: event.target.value } : entry
                          )
                        )
                      }
                    />
                  </Field>
                );
              })}
              {shared ? (
                <small className="muted">{t("widgets.article.shared")}</small>
              ) : (
                <button
                  type="button"
                  className={styles.share}
                  onClick={() => share(slot, asset.mediaId)}
                  disabled={!target && otherAtLimit}
                >
                  {t(
                    target
                      ? "widgets.article.replaceOther"
                      : other
                        ? "widgets.article.appendOther"
                        : "widgets.article.newOther",
                    {
                      language: otherLanguage,
                      number: number(index + 1),
                      slot: number(slot + 1)
                    }
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.actions}>
        {assets.length < articleRowSize && (
          <Button
            variant="secondary"
            type="button"
            disabled={atLimit}
            onClick={() => pick(assets.length)}
          >
            <Columns2 aria-hidden size={16} />
            {t("widgets.article.addColumn")}
          </Button>
        )}
        <Button variant="secondary" type="button" disabled={atLimit} onClick={addNext}>
          <Rows2 aria-hidden size={16} />
          {t("widgets.article.addRow")}
        </Button>
      </div>
    </div>
  );
}
