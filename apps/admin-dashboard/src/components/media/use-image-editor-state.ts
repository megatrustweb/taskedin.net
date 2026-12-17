import { useEffect, useMemo, useRef, useState } from "react";
import type { Area, Size } from "react-easy-crop";
import type { MediaFile } from "../../lib/types";
import {
  normalizedRotation,
  sourceFor,
  type ImageEditOperation,
  type RenderedPreview
} from "./image-edit-preview";

export type AspectChoice = "original" | "square" | "four-three" | "sixteen-nine" | "custom";
export type CropRect = { left: number; top: number; width: number; height: number };
type EditorSnapshot = {
  aspectChoice: AspectChoice;
  crop: { x: number; y: number };
  cropSize: Size | null;
  flipHorizontal: boolean;
  flipVertical: boolean;
  lockAspectRatio: boolean;
  resizeHeight: string;
  resizeTouched: boolean;
  resizeWidth: string;
  rotation: number;
  operations: ImageEditOperation[];
  workingSource: RenderedPreview | null;
  zoom: number;
};

export type ImageEditorState = ReturnType<typeof useImageEditorState>;

/** Keep a single undo entry for an entire pointer gesture and bound each stack to 50 edits. */
export function useImageEditorState(item: MediaFile | null) {
  const interactionSnapshotRef = useRef<EditorSnapshot | null>(null);
  const latestSnapshotRef = useRef<EditorSnapshot | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [cropPixels, setCropPixels] = useState<Area | null>(null);
  const [cropSize, setCropSize] = useState<Size | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [flipVertical, setFlipVertical] = useState(false);
  const [aspectChoice, setAspectChoice] = useState<AspectChoice>("original");
  const [resizeWidth, setResizeWidth] = useState("");
  const [resizeHeight, setResizeHeight] = useState("");
  const [resizeTouched, setResizeTouched] = useState(false);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);
  const [workingSource, setWorkingSource] = useState<RenderedPreview | null>(null);
  const [committedOperations, setCommittedOperations] = useState<ImageEditOperation[]>([]);
  const [cropDraft, setCropDraft] = useState<CropRect | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCrop({ x: 0, y: 0 });
    setCropPixels(null);
    setCropSize(null);
    setZoom(1);
    setRotation(0);
    setFlipHorizontal(false);
    setFlipVertical(false);
    setAspectChoice("original");
    setResizeWidth(item?.width ? String(item.width) : "");
    setResizeHeight(item?.height ? String(item.height) : "");
    setResizeTouched(false);
    setLockAspectRatio(true);
    setHistory([]);
    setFuture([]);
    setWorkingSource(sourceFor(item));
    setCommittedOperations([]);
    setCropDraft(null);
    setError(null);
  }, [item]);

  const aspect = useMemo(() => {
    if (aspectChoice === "square") return 1;
    if (aspectChoice === "four-three") return 4 / 3;
    if (aspectChoice === "sixteen-nine") return 16 / 9;
    if (aspectChoice === "custom" && cropSize?.width && cropSize.height) {
      return cropSize.width / cropSize.height;
    }
    return workingSource?.width && workingSource.height
      ? workingSource.width / workingSource.height
      : 4 / 3;
  }, [aspectChoice, cropSize, workingSource]);

  const editedAspect =
    cropPixels?.width && cropPixels.height ? cropPixels.width / cropPixels.height : aspect;
  const originalAspect =
    workingSource?.width && workingSource.height
      ? workingSource.width / workingSource.height
      : editedAspect;
  const sourceWidth = workingSource?.width ? String(workingSource.width) : "";
  const sourceHeight = workingSource?.height ? String(workingSource.height) : "";
  const hasUnsavedChanges = Boolean(
    item &&
    (committedOperations.length > 0 ||
      normalizedRotation(rotation) !== 0 ||
      flipHorizontal ||
      flipVertical ||
      aspectChoice !== "original" ||
      Math.abs(crop.x) > 0.01 ||
      Math.abs(crop.y) > 0.01 ||
      Math.abs(zoom - 1) > 0.001 ||
      (cropPixels && workingSource && Math.abs(cropPixels.width - workingSource.renderWidth) > 1) ||
      (cropPixels &&
        workingSource &&
        Math.abs(cropPixels.height - workingSource.renderHeight) > 1) ||
      resizeWidth !== sourceWidth ||
      resizeHeight !== sourceHeight)
  );

  function currentSnapshot(): EditorSnapshot {
    return {
      aspectChoice,
      crop: { ...crop },
      cropSize: cropSize ? { ...cropSize } : null,
      flipHorizontal,
      flipVertical,
      lockAspectRatio,
      resizeHeight,
      resizeTouched,
      resizeWidth,
      rotation,
      operations: committedOperations.map((operation) => ({ ...operation })),
      workingSource: workingSource ? { ...workingSource } : null,
      zoom
    };
  }

  latestSnapshotRef.current = currentSnapshot();

  function restoreSnapshot(snapshot: EditorSnapshot) {
    setAspectChoice(snapshot.aspectChoice);
    setCrop(snapshot.crop);
    setCropSize(snapshot.cropSize);
    setFlipHorizontal(snapshot.flipHorizontal);
    setFlipVertical(snapshot.flipVertical);
    setLockAspectRatio(snapshot.lockAspectRatio);
    setResizeHeight(snapshot.resizeHeight);
    setResizeTouched(snapshot.resizeTouched);
    setResizeWidth(snapshot.resizeWidth);
    setRotation(snapshot.rotation);
    setCommittedOperations(snapshot.operations);
    setWorkingSource(snapshot.workingSource);
    setZoom(snapshot.zoom);
    setCropDraft(null);
    setError(null);
  }

  function recordEdit(update: () => void) {
    setHistory((current) => [...current.slice(-49), currentSnapshot()]);
    setFuture([]);
    update();
  }

  function beginInteraction() {
    interactionSnapshotRef.current ??= currentSnapshot();
  }

  function endInteraction() {
    const before = interactionSnapshotRef.current;
    const after = latestSnapshotRef.current;
    interactionSnapshotRef.current = null;
    if (!before || !after || JSON.stringify(before) === JSON.stringify(after)) return;
    setHistory((current) => [...current.slice(-49), before]);
    setFuture([]);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory((current) => current.slice(0, -1));
    setFuture((current) => [currentSnapshot(), ...current].slice(0, 50));
    restoreSnapshot(previous);
  }

  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture((current) => current.slice(1));
    setHistory((current) => [...current.slice(-49), currentSnapshot()]);
    restoreSnapshot(next);
  }

  const reset = () => {
    setCrop({ x: 0, y: 0 });
    setCropSize(null);
    setZoom(1);
    setRotation(0);
    setFlipHorizontal(false);
    setFlipVertical(false);
    setAspectChoice("original");
    setResizeWidth(item?.width ? String(item.width) : "");
    setResizeHeight(item?.height ? String(item.height) : "");
    setResizeTouched(false);
    setWorkingSource(sourceFor(item));
    setCommittedOperations([]);
    setCropDraft(null);
    setError(null);
  };

  function updateResizeWidth(value: string) {
    recordEdit(() => {
      setResizeTouched(true);
      setResizeWidth(value);
      const width = Number(value);
      if (lockAspectRatio && Number.isFinite(width) && width > 0 && originalAspect > 0) {
        setResizeHeight(String(Math.max(1, Math.round(width / originalAspect))));
      }
    });
  }

  function updateResizeHeight(value: string) {
    recordEdit(() => {
      setResizeTouched(true);
      setResizeHeight(value);
      const height = Number(value);
      if (lockAspectRatio && Number.isFinite(height) && height > 0 && originalAspect > 0) {
        setResizeWidth(String(Math.max(1, Math.round(height * originalAspect))));
      }
    });
  }

  function commitPreview(rendered: RenderedPreview, operation: ImageEditOperation) {
    setHistory((current) => [...current.slice(-49), currentSnapshot()]);
    setFuture([]);
    setCommittedOperations((current) => [...current, operation]);
    setWorkingSource(rendered);
    setCrop({ x: 0, y: 0 });
    setCropPixels(null);
    setCropSize(null);
    setCropDraft(null);
    setZoom(1);
    setRotation(0);
    setFlipHorizontal(false);
    setFlipVertical(false);
    setAspectChoice("original");
    setResizeWidth(String(rendered.width));
    setResizeHeight(String(rendered.height));
    setResizeTouched(false);
    setLockAspectRatio(true);
  }

  return {
    aspect,
    aspectChoice,
    setAspectChoice,
    crop,
    setCrop,
    cropDraft,
    setCropDraft,
    cropPixels,
    setCropPixels,
    cropSize,
    setCropSize,
    zoom,
    setZoom,
    rotation,
    setRotation,
    flipHorizontal,
    setFlipHorizontal,
    flipVertical,
    setFlipVertical,
    resizeHeight,
    setResizeHeight,
    resizeWidth,
    setResizeWidth,
    resizeTouched,
    setResizeTouched,
    lockAspectRatio,
    setLockAspectRatio,
    sourceWidth,
    sourceHeight,
    updateResizeWidth,
    updateResizeHeight,
    workingSource,
    committedOperations,
    commitPreview,
    hasUnsavedChanges,
    canUndo: !!history.length,
    canRedo: !!future.length,
    undo,
    redo,
    recordEdit,
    reset,
    beginInteraction,
    endInteraction,
    error,
    setError
  };
}
