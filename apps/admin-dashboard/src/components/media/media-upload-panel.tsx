"use client";

import { CheckCircle2, FilePlus2, Loader2, Trash2, UploadCloud, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  acceptedMediaExtensions,
  formatFileSize,
  mediaFileTypeFor,
  mediaFileTypeLabelKey,
  mediaUploadValidation,
  type MediaFileType
} from "../../lib/media-picker";
import type { MediaFile, MediaFolder } from "../../lib/types";
import { mediaFolderOptions } from "../../lib/media-folders";
import { useAuth } from "../../lib/auth-context";
import { LocalizedField, type LocalizedFieldLanguage } from "../localized-field";
import { Button, ErrorState, Field, SelectInput } from "../ui";
import { TableIconButton } from "../data-table/admin-data-table";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";
import { BidiIsolate } from "../bidi-isolate";

type UploadStatus = "ready" | "uploading" | "uploaded" | "error";
type LocalizedMetadataKey = "altText" | "title" | "caption" | "description";

interface UploadMetadata {
  altText: { ar: string; en: string };
  title: { ar: string; en: string };
  caption: { ar: string; en: string };
  description: { ar: string; en: string };
}

interface UploadQueueItem {
  id: string;
  file: File;
  status: UploadStatus;
  error?: string;
  metadata: UploadMetadata;
  width?: number;
  height?: number;
}

function queueId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function initialMetadata(file: File): UploadMetadata {
  const title = file.name
    .replace(/\.[^.]+$/, "")
    .replaceAll(/[-_]+/g, " ")
    .trim();
  return {
    altText: { ar: "", en: "" },
    title: { ar: "", en: title },
    caption: { ar: "", en: "" },
    description: { ar: "", en: "" }
  };
}

async function readImageDimensions(file: File) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return {};
  try {
    const bitmap = await createImageBitmap(file);
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dimensions;
  } catch {
    return {};
  }
}

export function MediaUploadPanel({
  defaultFolderId = null,
  onUploadComplete
}: Readonly<{
  defaultFolderId?: string | null;
  onUploadComplete?: (items: MediaFile[]) => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const inputRef = useRef<HTMLInputElement>(null);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [folderId, setFolderId] = useState(defaultFolderId ?? "");
  const [items, setItems] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .mediaFolders()
      .then((response) => setFolders(response.items))
      .catch((loadError: unknown) =>
        setError(localizeAdminError(loadError, i18n, "media.errors.folders"))
      );
  }, [api, i18n]);

  const addFiles = useCallback(
    async (files: File[]) => {
      const next: UploadQueueItem[] = [];
      for (const file of files) {
        const validation = mediaUploadValidation(file);
        const dimensions = await readImageDimensions(file);
        next.push({
          id: queueId(),
          file,
          status: validation ? "error" : "ready",
          error: validation
            ? t(
                validation.key,
                validation.values?.type
                  ? {
                      ...validation.values,
                      type: t(mediaFileTypeLabelKey(validation.values.type as MediaFileType))
                    }
                  : validation.values
              )
            : undefined,
          metadata: initialMetadata(file),
          ...dimensions
        });
      }
      setItems((current) => [...current, ...next]);
    },
    [t]
  );

  function updateMetadata(
    id: string,
    key: LocalizedMetadataKey,
    language: LocalizedFieldLanguage,
    value: string
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              metadata: {
                ...item.metadata,
                [key]: { ...item.metadata[key], [language]: value }
              }
            }
          : item
      )
    );
  }

  async function uploadAll() {
    const ready = items.filter(
      (item) =>
        (item.status === "ready" || item.status === "error") && !mediaUploadValidation(item.file)
    );
    if (!ready.length) return;
    setIsUploading(true);
    setError(null);
    const uploaded: MediaFile[] = [];

    for (const item of ready) {
      if (mediaUploadValidation(item.file)) continue;
      setItems((current) =>
        current.map((candidate) =>
          candidate.id === item.id
            ? { ...candidate, status: "uploading", error: undefined }
            : candidate
        )
      );
      const formData = new FormData();
      formData.set("file", item.file);
      if (folderId) formData.set("folderId", folderId);
      for (const key of ["altText", "title", "caption", "description"] as const) {
        const value = item.metadata[key];
        if (value.ar) formData.set(`${key}Ar`, value.ar);
        if (value.en) formData.set(`${key}En`, value.en);
      }
      if (item.width) formData.set("width", String(item.width));
      if (item.height) formData.set("height", String(item.height));

      try {
        const result = await api.uploadMedia(formData);
        uploaded.push({ ...result, fileType: mediaFileTypeFor(result) });
        setItems((current) =>
          current.map((candidate) =>
            candidate.id === item.id ? { ...candidate, status: "uploaded" } : candidate
          )
        );
      } catch (uploadError) {
        setItems((current) =>
          current.map((candidate) =>
            candidate.id === item.id
              ? {
                  ...candidate,
                  status: "error",
                  error: localizeAdminError(uploadError, i18n, "media.upload.errors.fileFallback")
                }
              : candidate
          )
        );
      }
    }
    setIsUploading(false);
    if (uploaded.length) onUploadComplete?.(uploaded);
  }

  const readyCount = items.filter(
    (item) =>
      (item.status === "ready" || item.status === "error") && !mediaUploadValidation(item.file)
  ).length;

  return (
    <div className="media-upload-workspace">
      {error ? <ErrorState message={error} /> : null}
      <div
        className={`media-drop-zone${isDragging ? " is-dragging" : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setIsDragging(false);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          void addFiles([...event.dataTransfer.files]);
        }}
      >
        <UploadCloud aria-hidden="true" size={38} />
        <div>
          <strong>{t("media.upload.dropTitle")}</strong>
          <p>{t("media.upload.dropHint")}</p>
        </div>
        <Button onClick={() => inputRef.current?.click()} type="button" variant="secondary">
          <FilePlus2 aria-hidden="true" size={18} />
          {t("media.upload.chooseFiles")}
        </Button>
        <input
          accept={acceptedMediaExtensions}
          className="sr-only"
          multiple
          onChange={(event) => {
            void addFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
          ref={inputRef}
          type="file"
        />
      </div>

      {items.length ? (
        <section className="media-upload-queue">
          <div className="media-upload-queue__toolbar">
            <div>
              <h3>{t("media.upload.queue")}</h3>
              <span>{i18n.plural("media.upload.fileCount", items.length)}</span>
            </div>
            <Field label={t("media.upload.destination")}>
              <SelectInput onChange={(event) => setFolderId(event.target.value)} value={folderId}>
                <option value="">{t("media.folders.unfiled")}</option>
                {mediaFolderOptions(folders).map((option) => (
                  <option key={option.folder.id} value={option.folder.id}>
                    {option.label}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>

          <div className="media-upload-items">
            {items.map((item) => (
              <details className={`media-upload-item is-${item.status}`} key={item.id}>
                <summary>
                  <span className="media-upload-item__status">
                    {item.status === "uploading" ? <Loader2 aria-hidden="true" size={18} /> : null}
                    {item.status === "uploaded" ? (
                      <CheckCircle2 aria-hidden="true" size={18} />
                    ) : null}
                    {item.status === "error" ? <XCircle aria-hidden="true" size={18} /> : null}
                    {item.status === "ready" ? <FilePlus2 aria-hidden="true" size={18} /> : null}
                  </span>
                  <span className="media-upload-item__name">
                    <strong>
                      <BidiIsolate kind="technical">{item.file.name}</BidiIsolate>
                    </strong>
                    <small>
                      <BidiIsolate kind="technical">
                        {formatFileSize(item.file.size)}
                        {item.width && item.height ? ` - ${item.width} x ${item.height} px` : ""}
                      </BidiIsolate>
                    </small>
                    {item.error ? <small className="error">{item.error}</small> : null}
                  </span>
                  <TableIconButton
                    disabled={item.status === "uploading"}
                    icon={<Trash2 aria-hidden="true" size={17} />}
                    label={t("media.actions.removeFromQueue", { name: item.file.name })}
                    onClick={(event) => {
                      event.preventDefault();
                      setItems((current) =>
                        current.filter((candidate) => candidate.id !== item.id)
                      );
                    }}
                    tone="danger"
                  />
                </summary>
                <div className="media-upload-item__metadata">
                  <LocalizedField
                    label={t("media.metadata.titleField")}
                    onChange={(language, value) =>
                      updateMetadata(item.id, "title", language, value)
                    }
                    value={item.metadata.title}
                  />
                  <LocalizedField
                    hint={t("media.metadata.altHint")}
                    label={t("media.metadata.altText")}
                    onChange={(language, value) =>
                      updateMetadata(item.id, "altText", language, value)
                    }
                    value={item.metadata.altText}
                  />
                  <LocalizedField
                    kind="textarea"
                    label={t("media.metadata.caption")}
                    onChange={(language, value) =>
                      updateMetadata(item.id, "caption", language, value)
                    }
                    rows={2}
                    value={item.metadata.caption}
                  />
                  <LocalizedField
                    kind="textarea"
                    label={t("media.metadata.description")}
                    onChange={(language, value) =>
                      updateMetadata(item.id, "description", language, value)
                    }
                    rows={3}
                    value={item.metadata.description}
                  />
                </div>
              </details>
            ))}
          </div>

          <div className="media-upload-queue__actions">
            <Button
              disabled={isUploading || readyCount === 0}
              onClick={() => void uploadAll()}
              type="button"
            >
              {isUploading ? (
                <Loader2 aria-hidden="true" size={18} />
              ) : (
                <UploadCloud aria-hidden="true" size={18} />
              )}
              {isUploading
                ? t("media.upload.uploading")
                : t("media.upload.ready", {
                    count: readyCount ? i18n.number(readyCount) : t("media.upload.fileCount.zero")
                  })}
            </Button>
            <Button
              disabled={isUploading}
              onClick={() =>
                setItems((current) => current.filter((item) => item.status !== "uploaded"))
              }
              type="button"
              variant="secondary"
            >
              {t("media.actions.clearCompleted")}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
