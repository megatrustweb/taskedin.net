export interface PreviewMessageTarget {
  postMessage(message: unknown, targetOrigin: string): void;
}

export function notifyPreviewParentReady(target: PreviewMessageTarget | null, origin: string) {
  if (origin === "null") return;
  target?.postMessage({ type: "taskedin:preview-parent-ready" }, origin);
}

export function restartPreviewFrameHandshake(
  target: PreviewMessageTarget | null,
  origin: string,
  onAwaiting: () => void
) {
  onAwaiting();
  notifyPreviewParentReady(target, origin);
}
