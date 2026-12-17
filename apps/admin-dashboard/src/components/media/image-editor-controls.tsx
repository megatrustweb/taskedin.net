import {
  Crop as CropIcon,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Scan,
  Undo2,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";
import { Button, Field, SelectInput, TextInput } from "../ui";
import type { AspectChoice, ImageEditorState } from "./use-image-editor-state";

/** Toolbar actions record the previous frame so a reset can also be undone. */
export function ImageEditorToolbar({ editor }: { editor: ImageEditorState }) {
  const { t } = useAdminI18n();
  const {
    zoom,
    setZoom,
    recordEdit,
    setRotation,
    flipHorizontal,
    setFlipHorizontal,
    flipVertical,
    setFlipVertical,
    reset,
    canUndo,
    canRedo,
    undo,
    redo
  } = editor;
  return (
    <div className="media-image-editor__toolbar">
      <TableIconButton
        disabled={zoom <= 0.5}
        icon={<ZoomOut aria-hidden="true" size={18} />}
        label={t("media.viewer.zoomOut")}
        onClick={() => {
          recordEdit(() => setZoom((current) => Math.max(0.5, current - 0.1)));
        }}
      />
      <span>{Math.round(zoom * 100)}%</span>
      <TableIconButton
        disabled={zoom >= 4}
        icon={<ZoomIn aria-hidden="true" size={18} />}
        label={t("media.viewer.zoomIn")}
        onClick={() => {
          recordEdit(() => setZoom((current) => Math.min(4, current + 0.1)));
        }}
      />
      <TableIconButton
        icon={<RotateCcw aria-hidden="true" size={18} />}
        label={t("media.editor.rotateLeft")}
        onClick={() => {
          recordEdit(() => setRotation((current) => current - 90));
        }}
      />
      <TableIconButton
        icon={<RotateCw aria-hidden="true" size={18} />}
        label={t("media.editor.rotateRight")}
        onClick={() => {
          recordEdit(() => setRotation((current) => current + 90));
        }}
      />
      <TableIconButton
        aria-pressed={flipHorizontal}
        icon={<FlipHorizontal2 aria-hidden="true" size={18} />}
        label={t("media.editor.flipHorizontal")}
        onClick={() => {
          recordEdit(() => setFlipHorizontal((current) => !current));
        }}
      />
      <TableIconButton
        aria-pressed={flipVertical}
        icon={<FlipVertical2 aria-hidden="true" size={18} />}
        label={t("media.editor.flipVertical")}
        onClick={() => {
          recordEdit(() => setFlipVertical((current) => !current));
        }}
      />
      <TableIconButton
        icon={<Scan aria-hidden="true" size={18} />}
        label={t("media.editor.reset")}
        onClick={() => recordEdit(reset)}
      />
      <div className="media-image-editor__toolbar-spacer" />
      <TableIconButton
        disabled={!canUndo}
        icon={<Undo2 aria-hidden="true" size={18} />}
        label={t("media.editor.undo")}
        onClick={undo}
      />
      <TableIconButton
        disabled={!canRedo}
        icon={<Redo2 aria-hidden="true" size={18} />}
        label={t("media.editor.redo")}
        onClick={redo}
      />
    </div>
  );
}

interface ImageEditorSettingsProps {
  editor: ImageEditorState;
  isRenderingPreview: boolean;
  isSaving: boolean;
  applyCropPreview: () => Promise<void>;
  applyResizePreview: () => Promise<void>;
  save: (mode: "COPY" | "REPLACE") => Promise<void>;
  requestClose: () => void;
}

/** Preview actions stay local until the staff member chooses a save mode. */
export function ImageEditorSettings({
  editor,
  isRenderingPreview,
  isSaving,
  applyCropPreview,
  applyResizePreview,
  save,
  requestClose
}: ImageEditorSettingsProps) {
  const { t } = useAdminI18n();
  const {
    cropPixels,
    recordEdit,
    aspectChoice,
    setAspectChoice,
    setCropSize,
    workingSource,
    lockAspectRatio,
    setLockAspectRatio,
    resizeWidth,
    resizeHeight,
    sourceWidth,
    sourceHeight,
    setResizeWidth,
    setResizeHeight,
    setResizeTouched,
    updateResizeWidth,
    updateResizeHeight
  } = editor;
  return (
    <aside className="media-image-editor__settings">
      <section className="media-image-editor__section">
        <div className="media-image-editor__section-heading">
          <h3>{t("media.editor.crop")}</h3>
          <span>
            {cropPixels
              ? `${Math.round(cropPixels.width)} x ${Math.round(cropPixels.height)} px`
              : t("media.editor.preparingCrop")}
          </span>
        </div>
        <Field label={t("media.editor.ratio")}>
          <SelectInput
            onChange={(event) => {
              const next = event.target.value as AspectChoice;
              recordEdit(() => {
                setAspectChoice(next);
                if (next !== "custom") setCropSize(null);
              });
            }}
            value={aspectChoice}
          >
            <option value="original">{t("media.editor.ratio.original")}</option>
            <option value="square">{t("media.editor.ratio.square")}</option>
            <option value="four-three">{t("media.editor.ratio.fourThree")}</option>
            <option value="sixteen-nine">{t("media.editor.ratio.sixteenNine")}</option>
            <option value="custom">{t("media.editor.ratio.custom")}</option>
          </SelectInput>
        </Field>
        <p className="muted">{t("media.editor.cropHint")}</p>
        <Button
          disabled={isRenderingPreview || !cropPixels}
          onClick={() => void applyCropPreview()}
          type="button"
          variant="secondary"
        >
          <CropIcon aria-hidden="true" size={17} />
          {isRenderingPreview ? t("media.editor.applying") : t("media.editor.cropApply")}
        </Button>
      </section>

      <section className="media-image-editor__section">
        <div className="media-image-editor__section-heading">
          <h3>{t("media.editor.resize")}</h3>
          <span>
            {t("media.editor.current", {
              dimensions:
                workingSource?.width && workingSource.height
                  ? `${workingSource.width} x ${workingSource.height} px`
                  : t("media.editor.unknown")
            })}
          </span>
        </div>
        <label className="media-image-editor__aspect-lock">
          <input
            checked={lockAspectRatio}
            onChange={(event) => {
              const next = event.target.checked;
              recordEdit(() => {
                setLockAspectRatio(next);
                if (next) {
                  setResizeWidth(sourceWidth);
                  setResizeHeight(sourceHeight);
                  setResizeTouched(false);
                }
              });
            }}
            type="checkbox"
          />
          <Lock aria-hidden="true" size={15} /> {t("media.editor.preserveAspect")}
        </label>
        <div className="grid cols-2 media-image-editor__resize-inputs">
          <Field label={t("media.editor.width")}>
            <TextInput
              dir="ltr"
              inputMode="numeric"
              max={10000}
              min={1}
              onChange={(event) => updateResizeWidth(event.target.value)}
              placeholder={t("media.editor.auto")}
              type="number"
              value={resizeWidth}
            />
          </Field>
          <Field label={t("media.editor.height")}>
            <TextInput
              dir="ltr"
              inputMode="numeric"
              max={10000}
              min={1}
              onChange={(event) => updateResizeHeight(event.target.value)}
              placeholder={t("media.editor.auto")}
              type="number"
              value={resizeHeight}
            />
          </Field>
        </div>
        <div className="media-image-editor__resize-actions">
          <Button
            disabled={isRenderingPreview || !cropPixels}
            onClick={() => void applyResizePreview()}
            type="button"
            variant="secondary"
          >
            {isRenderingPreview ? t("media.editor.applying") : t("media.editor.resizeApply")}
          </Button>
        </div>
      </section>

      <div className="media-image-editor__save-actions">
        <Button disabled={isSaving || !cropPixels} onClick={() => void save("COPY")} type="button">
          <Save aria-hidden="true" size={17} />
          {isSaving ? t("media.editor.saving") : t("media.editor.saveCopy")}
        </Button>
        <Button
          disabled={isSaving || !cropPixels}
          onClick={() => void save("REPLACE")}
          type="button"
          variant="secondary"
        >
          {t("media.editor.replaceOriginal")}
        </Button>
        <Button disabled={isSaving} onClick={requestClose} type="button" variant="secondary">
          {t("media.actions.cancel")}
        </Button>
      </div>
    </aside>
  );
}
