import type { Area } from "react-easy-crop";
import { resolveMediaUrl } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";

export type ResizeTarget = { width?: number; height?: number };
export type RenderedPreview = {
  url: string;
  width: number;
  height: number;
  renderWidth: number;
  renderHeight: number;
};
export type ImageEditOperation = {
  rotation: 0 | 90 | 180 | 270;
  flipHorizontal: boolean;
  flipVertical: boolean;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  resizeWidth?: number;
  resizeHeight?: number;
};

export function normalizedRotation(value: number): 0 | 90 | 180 | 270 {
  return (((value % 360) + 360) % 360) as 0 | 90 | 180 | 270;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load this image for editing."));
    image.src = url;
  });
}

function fittedDimensions(sourceWidth: number, sourceHeight: number, target: ResizeTarget) {
  if (target.width && target.height) {
    return {
      width: target.width,
      height: target.height
    };
  }
  if (target.width) {
    return {
      width: target.width,
      height: Math.max(1, Math.round((target.width * sourceHeight) / sourceWidth))
    };
  }
  if (target.height) {
    return {
      width: Math.max(1, Math.round((target.height * sourceWidth) / sourceHeight)),
      height: target.height
    };
  }
  return { width: sourceWidth, height: sourceHeight };
}

/** Render at up to 1600 pixels while retaining the full-resolution dimensions for the API. */
export async function renderEditedPreview({
  crop,
  flipHorizontal,
  flipVertical,
  logicalScale,
  resize,
  rotation,
  url
}: {
  crop: Area;
  flipHorizontal: boolean;
  flipVertical: boolean;
  logicalScale: { x: number; y: number };
  resize: ResizeTarget;
  rotation: number;
  url: string;
}): Promise<RenderedPreview> {
  const image = await loadImage(url);
  const normalized = normalizedRotation(rotation);
  const swapsAxes = normalized === 90 || normalized === 270;
  const rotatedWidth = swapsAxes ? image.naturalHeight : image.naturalWidth;
  const rotatedHeight = swapsAxes ? image.naturalWidth : image.naturalHeight;
  const rotatedCanvas = document.createElement("canvas");
  rotatedCanvas.width = rotatedWidth;
  rotatedCanvas.height = rotatedHeight;
  const rotatedContext = rotatedCanvas.getContext("2d");
  if (!rotatedContext) throw new Error("Image preview is not supported by this browser.");
  rotatedContext.translate(rotatedWidth / 2, rotatedHeight / 2);
  rotatedContext.rotate((normalized * Math.PI) / 180);
  rotatedContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  const cropX = Math.max(0, Math.min(Math.round(crop.x), rotatedWidth - 1));
  const cropY = Math.max(0, Math.min(Math.round(crop.y), rotatedHeight - 1));
  const cropWidth = Math.max(1, Math.min(Math.round(crop.width), rotatedWidth - cropX));
  const cropHeight = Math.max(1, Math.min(Math.round(crop.height), rotatedHeight - cropY));
  const logicalCropWidth = Math.max(1, Math.round(cropWidth * logicalScale.x));
  const logicalCropHeight = Math.max(1, Math.round(cropHeight * logicalScale.y));
  const output = fittedDimensions(logicalCropWidth, logicalCropHeight, resize);
  const previewScale = Math.min(1, 1600 / Math.max(output.width, output.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(output.width * previewScale));
  canvas.height = Math.max(1, Math.round(output.height * previewScale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image preview is not supported by this browser.");
  context.save();
  context.translate(flipHorizontal ? canvas.width : 0, flipVertical ? canvas.height : 0);
  context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
  context.drawImage(
    rotatedCanvas,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height
  );
  context.restore();
  return {
    url: canvas.toDataURL("image/png"),
    ...output,
    renderWidth: canvas.width,
    renderHeight: canvas.height
  };
}

export function sourceFor(item: MediaFile | null): RenderedPreview | null {
  if (!item?.width || !item.height) return null;
  return {
    url: resolveMediaUrl(item),
    width: item.width,
    height: item.height,
    renderWidth: item.width,
    renderHeight: item.height
  };
}

/** A quarter turn swaps the coordinate axes before cropping the previous preview. */
export function previewScaleFor(workingSource: RenderedPreview, rotation: number) {
  const swapsAxes = [90, 270].includes(normalizedRotation(rotation));
  return swapsAxes
    ? {
        x: workingSource.height / workingSource.renderHeight,
        y: workingSource.width / workingSource.renderWidth
      }
    : {
        x: workingSource.width / workingSource.renderWidth,
        y: workingSource.height / workingSource.renderHeight
      };
}

export function imageEditOperation({
  workingSource,
  rotation,
  cropPixels,
  flipHorizontal,
  flipVertical,
  resize
}: {
  workingSource: RenderedPreview;
  rotation: number;
  cropPixels: Area;
  flipHorizontal: boolean;
  flipVertical: boolean;
  resize: ResizeTarget;
}): ImageEditOperation {
  const normalized = normalizedRotation(rotation);
  const swapsAxes = normalized === 90 || normalized === 270;
  const rotatedWidth = swapsAxes ? workingSource.height : workingSource.width;
  const rotatedHeight = swapsAxes ? workingSource.width : workingSource.height;
  const scale = previewScaleFor(workingSource, rotation);
  const cropX = Math.max(0, Math.min(Math.round(cropPixels.x * scale.x), rotatedWidth - 1));
  const cropY = Math.max(0, Math.min(Math.round(cropPixels.y * scale.y), rotatedHeight - 1));
  return {
    rotation: normalized,
    flipHorizontal,
    flipVertical,
    cropX,
    cropY,
    cropWidth: Math.max(1, Math.min(Math.round(cropPixels.width * scale.x), rotatedWidth - cropX)),
    cropHeight: Math.max(
      1,
      Math.min(Math.round(cropPixels.height * scale.y), rotatedHeight - cropY)
    ),
    resizeWidth: resize.width,
    resizeHeight: resize.height
  };
}
