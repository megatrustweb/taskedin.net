import type { Page } from "@playwright/test";

export async function delayPopupPreview(page: Page) {
  await page.addInitScript(() => {
    if (window === window.parent) return;
    const previewWindow = window as Window & {
      __releasePopupPreview?: (identity?: string) => void;
      __hasHeldPopupPreview?: boolean;
    };
    let hold = true;
    let pending: MessageEvent | undefined;
    // Delay only the real parent payload; keep the preview origin/source checks intact.
    window.addEventListener(
      "message",
      (event) => {
        if (
          hold &&
          event.source === window.parent &&
          event.data?.type === "taskedin:page-preview" &&
          event.data.payload?.mode === "popup"
        ) {
          pending = event;
          previewWindow.__hasHeldPopupPreview = true;
          event.stopImmediatePropagation();
        }
      },
      true
    );
    previewWindow.__releasePopupPreview = (identity) => {
      hold = false;
      if (!pending) return;
      // A different valid fixture identity exercises the actual unmount/mount effects.
      const data = identity
        ? {
            ...pending.data,
            payload: {
              ...pending.data.payload,
              popup: { ...pending.data.payload.popup, id: identity }
            }
          }
        : pending.data;
      window.dispatchEvent(
        new MessageEvent("message", {
          data,
          origin: pending.origin,
          source: pending.source
        })
      );
    };
  });
}

export async function waitForDelayedPopupPreview(page: Page) {
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin-preview"));
  if (!frame) throw new Error("The Popup preview frame is missing.");
  await frame.waitForFunction(
    () => (window as Window & { __hasHeldPopupPreview?: boolean }).__hasHeldPopupPreview
  );
  return frame;
}

export async function releasePopupPreview(page: Page, identity?: string) {
  const frame = await waitForDelayedPopupPreview(page);
  await frame.evaluate(
    (nextIdentity) =>
      (
        window as Window & { __releasePopupPreview?: (identity?: string) => void }
      ).__releasePopupPreview?.(nextIdentity),
    identity
  );
}
