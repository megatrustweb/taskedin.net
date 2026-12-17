"use client";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MediaFile } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";
import { TableIconButton } from "../data-table/admin-data-table";
import { Button } from "../ui";
import { useSnackbar } from "../snackbar-provider";
import { MediaDialog } from "./media-dialog";
import {
  imageEditOperation,
  previewScaleFor,
  renderEditedPreview,
  type ResizeTarget
} from "./image-edit-preview";
import { useImageEditorState } from "./use-image-editor-state";
import { ImageCropStage } from "./image-crop-stage";
import { ImageEditorSettings, ImageEditorToolbar } from "./image-editor-controls";

/** Coordinate the preview pipeline, persistence and discard confirmation for one file. */
export function MediaImageEditorDialog({
  backLabel,
  item,
  onBack,
  onClose,
  onSaved
}: Readonly<{
  backLabel?: string;
  item: MediaFile | null;
  onBack?: () => void;
  onClose: () => void;
  onSaved: (item: MediaFile) => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { notify } = useSnackbar();
  const skipCloseConfirmation = useRef(false);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [discardAction, setDiscardAction] = useState<"back" | "close" | null>(null);
  const editor = useImageEditorState(item);
  const {
    hasUnsavedChanges,
    cropPixels,
    workingSource,
    flipHorizontal,
    flipVertical,
    rotation,
    resizeTouched,
    resizeWidth,
    resizeHeight,
    error,
    setError,
    committedOperations,
    commitPreview
  } = editor;

  useEffect(() => {
    if (!error) return;
    notify({ title: t("media.editor.actionFailed"), message: error, tone: "error" });
  }, [error, notify, t]);

  useEffect(() => {
    setDiscardAction(null);
    skipCloseConfirmation.current = false;
  }, [item]);

  function requestClose() {
    if (skipCloseConfirmation.current || !hasUnsavedChanges) onClose();
    else setDiscardAction("close");
  }

  function requestBack() {
    if (skipCloseConfirmation.current || !hasUnsavedChanges) onBack?.();
    else setDiscardAction("back");
  }

  function parseResize(): ResizeTarget | null {
    const width = resizeWidth ? Number(resizeWidth) : undefined;
    const height = resizeHeight ? Number(resizeHeight) : undefined;
    if (
      (width !== undefined && (!Number.isInteger(width) || width < 1 || width > 10_000)) ||
      (height !== undefined && (!Number.isInteger(height) || height < 1 || height > 10_000))
    ) {
      setError(t("media.editor.validation.resize"));
      return null;
    }
    return { width, height };
  }

  async function applyOperation(resize: ResizeTarget) {
    if (!workingSource || !cropPixels) return;
    const operation = imageEditOperation({
      workingSource,
      rotation,
      cropPixels,
      flipHorizontal,
      flipVertical,
      resize
    });
    setIsRenderingPreview(true);
    setError(null);
    try {
      const rendered = await renderEditedPreview({
        crop: cropPixels,
        flipHorizontal,
        flipVertical,
        logicalScale: previewScaleFor(workingSource, rotation),
        resize,
        rotation,
        url: workingSource.url
      });
      commitPreview(rendered, operation);
    } catch {
      setError(t("media.editor.error.preview"));
    } finally {
      setIsRenderingPreview(false);
    }
  }

  async function applyCropPreview() {
    await applyOperation({});
  }

  async function applyResizePreview() {
    const resize = parseResize();
    if (!resize || (!resize.width && !resize.height)) return;
    await applyOperation(resize);
  }

  async function save(saveMode: "REPLACE" | "COPY") {
    if (!item || !cropPixels || !workingSource) return;
    const resize: ResizeTarget | null = resizeTouched ? parseResize() : {};
    if (!resize) return;
    const operation = imageEditOperation({
      workingSource,
      rotation,
      cropPixels,
      flipHorizontal,
      flipVertical,
      resize
    });
    setIsSaving(true);
    setError(null);
    try {
      const saved = await api.editMediaImage(item.id, {
        saveMode,
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        operations: [...committedOperations, operation]
      });
      skipCloseConfirmation.current = true;
      notify({
        title: t(
          saveMode === "COPY" ? "media.editor.feedback.copySaved" : "media.editor.feedback.updated"
        ),
        message: `${saved.width ?? "?"} x ${saved.height ?? "?"} px`,
        tone: "success"
      });
      onSaved(saved);
      onClose();
    } catch (saveError) {
      setError(localizeAdminError(saveError, i18n, "media.editor.error.save"));
    } finally {
      setIsSaving(false);
    }
  }

  function discardChanges() {
    const action = discardAction;
    setDiscardAction(null);
    if (action === "back") onBack?.();
    else if (action === "close") onClose();
  }

  return (
    <>
      <MediaDialog
        description={t("media.editor.description")}
        onClose={requestClose}
        open={Boolean(item)}
        size="editor"
        title={t("media.editor.title")}
        titleLeading={
          onBack ? (
            <TableIconButton
              icon={<ArrowLeft aria-hidden="true" size={19} />}
              label={backLabel ?? t("media.actions.back")}
              onClick={requestBack}
            />
          ) : undefined
        }
      >
        {item ? (
          <div className="media-image-editor">
            <ImageEditorToolbar editor={editor} />
            <div className="media-image-editor__workspace">
              <ImageCropStage editor={editor} />
              <ImageEditorSettings
                editor={editor}
                isRenderingPreview={isRenderingPreview}
                isSaving={isSaving}
                applyCropPreview={applyCropPreview}
                applyResizePreview={applyResizePreview}
                save={save}
                requestClose={requestClose}
              />
            </div>
          </div>
        ) : null}
      </MediaDialog>
      <MediaDialog
        description={t("media.editor.discardDescription")}
        onClose={() => setDiscardAction(null)}
        open={Boolean(discardAction)}
        size="medium"
        title={t("media.editor.discardTitle")}
      >
        <div className="media-confirm-dialog">
          <p>{t("media.editor.discardPrompt")}</p>
          <div className="actions">
            <Button onClick={discardChanges} type="button" variant="danger">
              {t("media.editor.discard")}
            </Button>
            <Button
              data-dialog-autofocus=""
              onClick={() => setDiscardAction(null)}
              type="button"
              variant="secondary"
            >
              {t("media.editor.keepEditing")}
            </Button>
          </div>
        </div>
      </MediaDialog>
    </>
  );
}
