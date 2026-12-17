import Cropper, { type Size } from "react-easy-crop";
import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { CropRect, ImageEditorState } from "./use-image-editor-state";

type CropResizeDirection = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

// Limit the selection to the part of the transformed image visible within the cropper.
function visibleImageSize(stage: HTMLDivElement | null) {
  const imageBounds = stage
    ?.querySelector<HTMLElement>(".reactEasyCrop_Image")
    ?.getBoundingClientRect();
  const stageBounds = stage?.getBoundingClientRect();
  if (!imageBounds || !stageBounds) return null;
  const maxWidth = Math.max(
    1,
    Math.min(stageBounds.width, imageBounds.right - stageBounds.left) -
      Math.max(0, imageBounds.left - stageBounds.left)
  );
  const maxHeight = Math.max(
    1,
    Math.min(stageBounds.height, imageBounds.bottom - stageBounds.top) -
      Math.max(0, imageBounds.top - stageBounds.top)
  );
  return { maxWidth, maxHeight };
}

function constrainCrop(
  size: Size,
  bounds: NonNullable<ReturnType<typeof visibleImageSize>>,
  custom: boolean
) {
  const { maxWidth, maxHeight } = bounds;
  if (custom) {
    return { width: Math.min(size.width, maxWidth), height: Math.min(size.height, maxHeight) };
  }
  const scale = Math.min(1, maxWidth / size.width, maxHeight / size.height);
  return { width: size.width * scale, height: size.height * scale };
}

/** Position drag handles in physical image coordinates in both interface languages. */
export function ImageCropStage({ editor }: { editor: ImageEditorState }) {
  const { t } = useAdminI18n();
  const {
    aspect,
    aspectChoice,
    beginInteraction,
    endInteraction,
    crop,
    setCrop,
    cropSize,
    setCropSize,
    setCropPixels,
    cropDraft,
    setCropDraft,
    flipHorizontal,
    flipVertical,
    zoom,
    setZoom,
    workingSource,
    rotation,
    setRotation
  } = editor;
  const cropperRef = useRef<HTMLDivElement>(null);
  const cropResizeRef = useRef<{
    bounds: CropRect;
    direction: CropResizeDirection;
    pointerId: number;
    rect: CropRect;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    if (!cropSize || !workingSource) return;
    const frame = window.requestAnimationFrame(() => {
      const bounds = visibleImageSize(cropperRef.current);
      if (!bounds) return;
      setCropSize((current) => {
        if (
          !current ||
          (current.width <= bounds.maxWidth + 0.5 && current.height <= bounds.maxHeight + 0.5)
        )
          return current;
        return constrainCrop(current, bounds, aspectChoice === "custom");
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [aspectChoice, cropSize, rotation, workingSource, zoom, setCropSize]);

  function cropHandlePointerDown(
    direction: CropResizeDirection,
    event: PointerEvent<HTMLButtonElement>
  ) {
    const stage = cropperRef.current?.getBoundingClientRect();
    const imageBounds = cropperRef.current
      ?.querySelector<HTMLElement>(".reactEasyCrop_Image")
      ?.getBoundingClientRect();
    if (!cropSize || !stage || !imageBounds) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    beginInteraction();
    const rect = {
      left: (stage.width - cropSize.width) / 2,
      top: (stage.height - cropSize.height) / 2,
      width: cropSize.width,
      height: cropSize.height
    };
    const bounds = {
      left: Math.max(0, imageBounds.left - stage.left),
      top: Math.max(0, imageBounds.top - stage.top),
      width:
        Math.min(stage.width, imageBounds.right - stage.left) -
        Math.max(0, imageBounds.left - stage.left),
      height:
        Math.min(stage.height, imageBounds.bottom - stage.top) -
        Math.max(0, imageBounds.top - stage.top)
    };
    cropResizeRef.current = {
      bounds,
      direction,
      pointerId: event.pointerId,
      rect,
      startX: event.clientX,
      startY: event.clientY
    };
    setCropDraft(rect);
  }

  function cropHandlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const resize = cropResizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    const minimum = 64;
    const deltaX = event.clientX - resize.startX;
    const deltaY = event.clientY - resize.startY;
    const boundsRight = resize.bounds.left + Math.max(minimum, resize.bounds.width);
    const boundsBottom = resize.bounds.top + Math.max(minimum, resize.bounds.height);
    let left = resize.rect.left;
    let top = resize.rect.top;
    let right = resize.rect.left + resize.rect.width;
    let bottom = resize.rect.top + resize.rect.height;

    if (resize.direction.includes("w")) {
      left = Math.max(resize.bounds.left, Math.min(resize.rect.left + deltaX, right - minimum));
    }
    if (resize.direction.includes("e")) {
      right = Math.min(
        boundsRight,
        Math.max(resize.rect.left + resize.rect.width + deltaX, left + minimum)
      );
    }
    if (resize.direction.includes("n")) {
      top = Math.max(resize.bounds.top, Math.min(resize.rect.top + deltaY, bottom - minimum));
    }
    if (resize.direction.includes("s")) {
      bottom = Math.min(
        boundsBottom,
        Math.max(resize.rect.top + resize.rect.height + deltaY, top + minimum)
      );
    }

    if (aspectChoice !== "custom") {
      const width = right - left;
      const height = width / aspect;
      bottom = Math.min(boundsBottom, top + height);
      right = Math.min(boundsRight, left + (bottom - top) * aspect);
    }
    setCropDraft({ left, top, width: right - left, height: bottom - top });
  }

  function finishCropResize() {
    const resize = cropResizeRef.current;
    if (!resize || !cropDraft) return;
    const stage = cropperRef.current?.getBoundingClientRect();
    if (!stage) return;
    const centerX = cropDraft.left + cropDraft.width / 2;
    const centerY = cropDraft.top + cropDraft.height / 2;
    const deltaX = centerX - stage.width / 2;
    const deltaY = centerY - stage.height / 2;
    setCrop((current) => ({ x: current.x - deltaX, y: current.y - deltaY }));
    setCropSize({ width: cropDraft.width, height: cropDraft.height });
    setCropDraft(null);
    cropResizeRef.current = null;
    window.requestAnimationFrame(endInteraction);
  }

  function cropHandleStyle(direction: CropResizeDirection): CSSProperties {
    if (!cropSize && !cropDraft) return {};
    const stage = cropperRef.current?.getBoundingClientRect();
    const rect =
      cropDraft ??
      (stage && cropSize
        ? {
            left: (stage.width - cropSize.width) / 2,
            top: (stage.height - cropSize.height) / 2,
            width: cropSize.width,
            height: cropSize.height
          }
        : null);
    if (!rect) return {};
    const onLeft = direction.includes("w");
    const onRight = direction.includes("e");
    const onTop = direction.includes("n");
    const onBottom = direction.includes("s");
    return {
      left: `${(onLeft ? rect.left : onRight ? rect.left + rect.width : rect.left + rect.width / 2) - 9}px`,
      top: `${(onTop ? rect.top : onBottom ? rect.top + rect.height : rect.top + rect.height / 2) - 9}px`
    };
  }

  const transform = `translate(${crop.x}px, ${crop.y}px) rotate(${rotation}deg) scale(${zoom}) scaleX(${flipHorizontal ? -1 : 1}) scaleY(${flipVertical ? -1 : 1})`;

  return (
    <div
      className="media-image-editor__cropper"
      data-crop-resizing={cropDraft ? "true" : undefined}
      ref={cropperRef}
    >
      {workingSource ? (
        <>
          <Cropper
            aspect={aspect}
            crop={crop}
            cropSize={cropSize ?? undefined}
            image={workingSource.url}
            maxZoom={4}
            minZoom={0.5}
            onCropChange={setCrop}
            onCropComplete={(_, pixels) => setCropPixels(pixels)}
            onCropSizeChange={(size) => {
              const bounds = visibleImageSize(cropperRef.current);
              const bounded = bounds
                ? constrainCrop(size, bounds, aspectChoice === "custom")
                : size;
              setCropSize((current) =>
                current &&
                Math.abs(current.width - bounded.width) < 0.5 &&
                Math.abs(current.height - bounded.height) < 0.5
                  ? current
                  : bounded
              );
            }}
            onInteractionEnd={endInteraction}
            onInteractionStart={beginInteraction}
            onRotationChange={setRotation}
            onZoomChange={setZoom}
            rotation={rotation}
            showGrid
            transform={transform}
            zoom={zoom}
          />
          {cropDraft ? (
            <div
              aria-hidden="true"
              className="media-image-editor__crop-draft"
              style={{
                height: cropDraft.height,
                left: cropDraft.left,
                top: cropDraft.top,
                width: cropDraft.width
              }}
            />
          ) : null}
          {cropSize
            ? (aspectChoice === "custom"
                ? (["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const)
                : (["se"] as const)
              ).map((direction) => (
                <button
                  aria-label={t("media.editor.cropHandle", { direction })}
                  className="media-image-editor__crop-handle"
                  data-direction={direction}
                  key={direction}
                  onPointerCancel={() => {
                    cropResizeRef.current = null;
                    setCropDraft(null);
                    endInteraction();
                  }}
                  onPointerDown={(event) => cropHandlePointerDown(direction, event)}
                  onPointerMove={cropHandlePointerMove}
                  onPointerUp={finishCropResize}
                  style={cropHandleStyle(direction)}
                  type="button"
                />
              ))
            : null}
        </>
      ) : null}
    </div>
  );
}
