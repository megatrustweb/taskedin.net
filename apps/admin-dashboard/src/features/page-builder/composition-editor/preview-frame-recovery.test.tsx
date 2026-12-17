import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PreviewOriginProvider, usePreviewUrl } from "./preview-origin";
import { reducePreviewFrame } from "./preview-frame-recovery";
import { parsePreviewMessage } from "./use-preview-bridge";

function Frame() {
  return <iframe src={usePreviewUrl("https://canonical.example", "ar", 2)} title="preview" />;
}

describe("protected preview frame", () => {
  it("never sends work in progress to the editable site if the renderer is unavailable", () => {
    const html = renderToStaticMarkup(
      <PreviewOriginProvider>
        <Frame />
      </PreviewOriginProvider>
    );
    expect(html).toContain("about:blank");
    expect(html).not.toContain("canonical.example");
  });

  it("uses the trusted renderer and retains locale and revision", () => {
    const html = renderToStaticMarkup(
      <PreviewOriginProvider origin="https://renderer.example">
        <Frame />
      </PreviewOriginProvider>
    );
    expect(html).toContain(
      "https://renderer.example/admin-preview?adminLocale=ar&amp;collectionRevision=2"
    );
    expect(html).not.toContain("canonical.example");
  });

  it("handles late load and ready messages without undoing failure or completing a detached frame", () => {
    const failed = reducePreviewFrame(
      { error: null, ready: false, instance: 0 },
      { type: "timeout" }
    );
    expect(failed.error).toBeTruthy();
    expect(reducePreviewFrame(failed, { type: "loading" })).toBe(failed);
    expect(reducePreviewFrame(failed, { type: "ready" })).toBe(failed);
    const origin = "https://renderer.example";
    expect(
      parsePreviewMessage(
        { data: { type: "taskedin:preview-ready" }, origin, source: null },
        { origin, source: null }
      )
    ).toBeNull();
    const retry = reducePreviewFrame(failed, { type: "retry" });
    expect(retry).toEqual({ error: null, ready: false, instance: 1 });
    const ready = reducePreviewFrame(retry, { type: "ready" });
    expect(ready.ready).toBe(true);
    expect(reducePreviewFrame(ready, { type: "timeout" })).toBe(ready);
  });
});
