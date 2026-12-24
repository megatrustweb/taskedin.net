import type { PublicMedia } from "@taskedin/shared-types-validation";
import { ImagePlus, X } from "lucide-react";
import { useContext, useState } from "react";
import { TableIconButton } from "../../../../components/data-table/admin-data-table";
import { MediaLibraryDialog } from "../../../../components/media/media-library-dialog";
import { Button } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import {
  compositionImageCategories,
  compositionMediaCategories,
  compositionPreviewMedia,
  compositionPreviewImage,
  CompositionMediaContext
} from "../../composition-editor/composition-media";
import type { MediaFile } from "../../../../lib/types";
import { issueMessage } from "../issue-fields";
import { SectionMediaFields } from "../../../../components/media/section-media-fields";
import { selectedText } from "../../composition-editor/section-media-text";
import { SectionImages, useLocalizedImage } from "../../composition-editor/localized-image-control";
import type { WidgetEditorProps } from "../types";
import styles from "./article-editor.module.css";

export function useArticleImagePicker<T>(
  onPick: (target: T, images: PublicMedia[]) => void,
  options?: { multiple: (target: T) => boolean; remaining: number }
) {
  const { t } = useAdminI18n();
  const { previewImage } = useContext(CompositionMediaContext);
  const [target, setTarget] = useState<T | null>(null);
  const [error, setError] = useState("");
  function commit(items: MediaFile[]) {
    if (target === null || !items.length) return;
    if (options?.multiple(target) && items.length > options.remaining) {
      setError(t("widgets.article.available", { count: options.remaining }));
      return;
    }
    const selected: PublicMedia[] = [];
    for (const item of items) {
      const media = options ? compositionPreviewMedia(item) : compositionPreviewImage(item);
      if (!media)
        return setError(
          t(options ? "widgets.article.unsupportedMedia" : "widgets.article.unsupported")
        );
      selected.push(media);
    }
    selected.forEach(previewImage);
    onPick(target, selected);
  }
  return {
    open: (next: T) => {
      setError("");
      setTarget(next);
    },
    dialog: (
      <>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        {target !== null && (
          <MediaLibraryDialog
            open
            allowedCategories={options ? compositionMediaCategories : compositionImageCategories}
            multiple={options?.multiple(target)}
            onClose={() => setTarget(null)}
            onSelect={(item) => commit([item])}
            onSelectMany={commit}
          />
        )}
      </>
    )
  };
}

export function ArticleImage({
  label,
  mediaId,
  onReplace,
  onRemove
}: Readonly<{
  label: string;
  mediaId: string;
  onReplace: () => void;
  onRemove?: () => void;
}>) {
  const { t } = useAdminI18n();
  const { media } = useContext(CompositionMediaContext);
  const image = media.find((item) => item.id === mediaId);
  const video = image?.mimeType.startsWith("video/");
  return (
    <div className={styles.image}>
      {video && image ? (
        <video controls playsInline aria-label={label} preload="none" src={image.url} />
      ) : image?.mimeType.startsWith("image/") ? (
        <img alt="" src={image.url} loading="lazy" />
      ) : mediaId ? (
        <small>{t("media.picker.fileUnavailable")}</small>
      ) : null}
      <div className={styles.actions}>
        <Button variant="secondary" type="button" onClick={onReplace}>
          <ImagePlus aria-hidden size={17} />
          {t(mediaId ? "media.actions.replace" : "media.actions.choose")}
        </Button>
        {mediaId && onRemove && (
          <TableIconButton
            icon={<X aria-hidden size={17} />}
            label={t("widgets.actions.removeNamed", { name: label })}
            onClick={onRemove}
            tone="danger"
          />
        )}
      </div>
    </div>
  );
}

export function ArticleCover({
  configKey,
  fallback,
  label,
  value,
  onChange,
  issues
}: Readonly<
  Pick<WidgetEditorProps, "value" | "issues" | "onChange"> & {
    configKey: "mediaId" | "coverMediaId";
    fallback?: string;
    label: string;
  }
>) {
  const { t } = useAdminI18n();
  const mediaId = value.config[configKey];
  const error = issueMessage(issues ?? [], "config." + configKey);
  function change(next?: string) {
    const config = { ...value.config };
    if (next) config[configKey] = next;
    else delete config[configKey];
    onChange({ ...value, config });
  }
  const cover = useLocalizedImage(
    label,
    [configKey],
    typeof mediaId === "string" ? mediaId : "",
    change
  );
  const section = useContext(SectionImages);
  const { media } = useContext(CompositionMediaContext);
  const file = media.find((image) => image.id === cover.value);
  const picker = useArticleImagePicker<boolean>((_, [image]) => {
    if (section) section.select(selectedText(image), () => cover.onChange(image.id));
    else cover.onChange(image.id);
  });
  return (
    <div role="group" aria-label={label} className="field" id={"widget-" + configKey} tabIndex={-1}>
      <div className="media-picker-heading">
        <strong>{label}</strong>
        {cover.controls}
      </div>
      <small className="media-size-tip">{t("common.mediaSize", { size: "1440 × 900" })}</small>
      <ArticleImage
        label={label}
        mediaId={cover.value || fallback || ""}
        onReplace={() => picker.open(true)}
        onRemove={cover.value ? () => cover.onChange("") : undefined}
      />
      {file && <SectionMediaFields file={file} />}
      {!cover.value && fallback && (
        <small className={styles.source}>{t("widgets.article.fromArticle")}</small>
      )}
      {error && <span className="field-error">{error}</span>}
      {picker.dialog}
    </div>
  );
}
