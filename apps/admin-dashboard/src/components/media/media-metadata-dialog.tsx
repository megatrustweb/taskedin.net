"use client";

import { Eye, ImageDown, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { formatDimensions, formatFileSize, resolveMediaUrl } from "../../lib/media-picker";
import { mediaFolderOptions, mediaFolderPath } from "../../lib/media-folders";
import type { MediaFile, MediaFolder } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";
import { BidiIsolate } from "../bidi-isolate";
import { LocalizedField } from "../localized-field";
import { Button, ErrorState, Field, SelectInput, TextInput } from "../ui";
import { canEditMediaImage } from "./media-actions-menu";
import { MediaDialog } from "./media-dialog";
import { MediaThumbnail } from "./media-thumbnail";

function localized(ar?: string | null, en?: string | null) {
  return { ar: ar ?? "", en: en ?? "" };
}

export function MediaMetadataDialog({
  folders,
  item,
  onClose,
  onEditImage,
  onView,
  onSaved
}: Readonly<{
  folders: MediaFolder[];
  item: MediaFile | null;
  onClose: () => void;
  onEditImage: (item: MediaFile) => void;
  onView: (item: MediaFile) => void;
  onSaved: (item: MediaFile) => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [fileName, setFileName] = useState("");
  const [folderId, setFolderId] = useState("");
  const [altText, setAltText] = useState({ ar: "", en: "" });
  const [title, setTitle] = useState({ ar: "", en: "" });
  const [caption, setCaption] = useState({ ar: "", en: "" });
  const [description, setDescription] = useState({ ar: "", en: "" });
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setFileName(item.fileName);
    setFolderId(item.folderId ?? "");
    setAltText(localized(item.altTextAr, item.altTextEn));
    setTitle(localized(item.titleAr, item.titleEn));
    setCaption(localized(item.captionAr, item.captionEn));
    setDescription(localized(item.descriptionAr, item.descriptionEn));
    setError(null);
  }, [item]);

  async function save() {
    if (!item) return;
    setIsSaving(true);
    setError(null);
    try {
      const saved = await api.updateMedia(item.id, {
        fileName,
        folderId: folderId || null,
        altTextAr: altText.ar,
        altTextEn: altText.en,
        titleAr: title.ar,
        titleEn: title.en,
        captionAr: caption.ar,
        captionEn: caption.en,
        descriptionAr: description.ar,
        descriptionEn: description.en
      });
      onSaved({ ...item, ...saved });
      onClose();
    } catch (saveError) {
      setError(localizeAdminError(saveError, i18n, "media.errors.metadata"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <MediaDialog
      description={t("media.metadata.dialogDescription")}
      onClose={onClose}
      open={Boolean(item)}
      size="large"
      title={t("media.metadata.title")}
    >
      {item ? (
        <div className="media-metadata-layout">
          <aside className="media-metadata-preview">
            <button
              aria-label={t("media.actions.actionsFor", { name: item.fileName })}
              className="media-metadata-preview__open"
              onClick={() => onView(item)}
              type="button"
            >
              <MediaThumbnail item={item} size="detail" />
              <span>
                <Eye aria-hidden="true" size={16} /> {t("media.actions.openPreview")}
              </span>
            </button>
            <dl>
              <div>
                <dt>{t("media.metadata.fileType")}</dt>
                <dd>
                  <BidiIsolate kind="technical">{item.mimeType}</BidiIsolate>
                </dd>
              </div>
              <div>
                <dt>{t("media.metadata.fileSize")}</dt>
                <dd>
                  <BidiIsolate kind="technical">{formatFileSize(item.fileSize)}</BidiIsolate>
                </dd>
              </div>
              <div>
                <dt>{t("media.metadata.dimensions")}</dt>
                <dd>
                  <BidiIsolate kind="technical">
                    {formatDimensions(item, t("media.notAvailable"))}
                  </BidiIsolate>
                </dd>
              </div>
              <div>
                <dt>{t("media.metadata.folder")}</dt>
                <dd>
                  {mediaFolderPath(folders, folderId || null, {
                    root: t("media.folders.root"),
                    unfiled: t("media.folders.unfiled")
                  })}
                </dd>
              </div>
              <div>
                <dt>{t("media.metadata.fileUrl")}</dt>
                <dd>
                  {item.publicUrl ? (
                    <a href={resolveMediaUrl(item)} rel="noreferrer" target="_blank">
                      <BidiIsolate kind="technical">{resolveMediaUrl(item)}</BidiIsolate>
                    </a>
                  ) : (
                    t("media.picker.fileUnavailable")
                  )}
                </dd>
              </div>
            </dl>
          </aside>
          <div className="media-metadata-form">
            {error ? <ErrorState message={error} /> : null}
            <Field label={t("media.metadata.fileName")}>
              <TextInput
                dir="ltr"
                onChange={(event) => setFileName(event.target.value)}
                value={fileName}
              />
            </Field>
            <Field label={t("media.metadata.folder")}>
              <SelectInput onChange={(event) => setFolderId(event.target.value)} value={folderId}>
                <option value="">
                  {mediaFolderPath(folders, null, {
                    root: t("media.folders.root"),
                    unfiled: t("media.folders.unfiled")
                  })}
                </option>
                {mediaFolderOptions(folders).map((option) => (
                  <option key={option.folder.id} value={option.folder.id}>
                    {option.label}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <LocalizedField
              label={t("media.metadata.titleField")}
              onChange={(language, value) =>
                setTitle((current) => ({ ...current, [language]: value }))
              }
              value={title}
            />
            <LocalizedField
              hint={t("media.metadata.altHint")}
              label={t("media.metadata.altText")}
              onChange={(language, value) =>
                setAltText((current) => ({ ...current, [language]: value }))
              }
              value={altText}
            />
            <LocalizedField
              kind="textarea"
              label={t("media.metadata.caption")}
              onChange={(language, value) =>
                setCaption((current) => ({ ...current, [language]: value }))
              }
              rows={2}
              value={caption}
            />
            <LocalizedField
              kind="textarea"
              label={t("media.metadata.description")}
              onChange={(language, value) =>
                setDescription((current) => ({ ...current, [language]: value }))
              }
              rows={4}
              value={description}
            />
            <div className="actions">
              <Button disabled={isSaving} onClick={() => void save()} type="button">
                <Save aria-hidden="true" size={18} />
                {isSaving ? t("media.actions.saving") : t("media.actions.saveDetails")}
              </Button>
              {canEditMediaImage(item) ? (
                <Button
                  onClick={() => {
                    onClose();
                    onEditImage(item);
                  }}
                  type="button"
                  variant="secondary"
                >
                  <ImageDown aria-hidden="true" size={17} /> {t("media.actions.editImage")}
                </Button>
              ) : null}
              <Button onClick={onClose} type="button" variant="secondary">
                {t("media.actions.cancel")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </MediaDialog>
  );
}
