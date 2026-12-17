import type { PublicMedia } from "@taskedin/shared-types-validation";
import { ImagePlus, X } from "lucide-react";
import { useContext, useState } from "react";
import { TableIconButton } from "../../../../components/data-table/admin-data-table";
import { MediaLibraryDialog } from "../../../../components/media/media-library-dialog";
import { Button } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import {
  compositionImageCategories,
  compositionPreviewImage,
  CompositionMediaContext
} from "../../composition-editor/composition-media";
import { issueMessage } from "../issue-fields";
import type { WidgetEditorProps } from "../types";
import styles from "./article-editor.module.css";

export function useArticleImagePicker<T>(onPick: (target: T, image: PublicMedia) => void) {
  const { t } = useAdminI18n();
  const { previewImage } = useContext(CompositionMediaContext);
  const [target, setTarget] = useState<T | null>(null);
  const [error, setError] = useState(false);
  return {
    open: (next: T) => {
      setError(false);
      setTarget(next);
    },
    dialog: (
      <>
        {error && (
          <p role="alert" className="field-error">
            {t("widgets.article.unsupported")}
          </p>
        )}
        {target !== null && (
          <MediaLibraryDialog
            open
            allowedCategories={compositionImageCategories}
            onClose={() => setTarget(null)}
            onSelect={(item) => {
              const image = compositionPreviewImage(item);
              if (!image) return setError(true);
              previewImage(image);
              onPick(target, image);
            }}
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
  const image = media.find((item) => item.id === mediaId && item.mimeType.startsWith("image/"));
  return (
    <div className={styles.image}>
      <small className="media-size-tip">{t("common.mediaSize", { size: "1440 × 900" })}</small>
      {image ? (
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
  label,
  value,
  onChange,
  issues
}: Readonly<
  Pick<WidgetEditorProps, "value" | "issues" | "onChange"> & {
    configKey: "mediaId" | "coverMediaId";
    label: string;
  }
>) {
  const mediaId = value.config[configKey];
  const error = issueMessage(issues ?? [], "config." + configKey);
  function change(next?: string) {
    const config = { ...value.config };
    if (next) config[configKey] = next;
    else delete config[configKey];
    onChange({ ...value, config });
  }
  const picker = useArticleImagePicker<boolean>((_, image) => change(image.id));
  return (
    <div role="group" aria-label={label} className="field" id={"widget-" + configKey} tabIndex={-1}>
      <strong>{label}</strong>
      <ArticleImage
        label={label}
        mediaId={typeof mediaId === "string" ? mediaId : ""}
        onReplace={() => picker.open(true)}
        onRemove={() => change()}
      />
      {error && <span className="field-error">{error}</span>}
      {picker.dialog}
    </div>
  );
}
