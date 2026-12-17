import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { PopupPreviewReopenButton } from "./promotional-popup.client";

describe("promotional popup presentation", () => {
  it("localizes preview controls independently", () => {
    const html = renderToStaticMarkup(<PopupPreviewReopenButton language="ar" onClick={vi.fn()} />);
    expect(html).toContain("إعادة فتح معاينة النافذة");
  });

  it("renders an accessible centered preview reopen control", () => {
    const markup = renderToStaticMarkup(
      <PopupPreviewReopenButton language="en" onClick={vi.fn()} />
    );
    expect(markup).toContain("Reopen popup preview");
    expect(markup).toContain("promotional-popup__preview-reopen");
    expect(markup).toContain('autofocus=""');
    expect(markup).toContain('type="button"');
  });

  it("requires Page context for live rendering but keeps preview mutation-free", () => {
    const source = readFileSync(new URL("./promotional-popup.client.tsx", import.meta.url), "utf8");
    const liveGate = readFileSync(
      new URL("./live-promotional-popup.client.tsx", import.meta.url),
      "utf8"
    );
    const dialog = readFileSync(new URL("./popup-dialog.tsx", import.meta.url), "utf8");
    expect(source).toContain("type PromotionalPopupProps");
    expect(source).toContain("preview: true; pageId?: never");
    expect(source).toContain("preview?: false; pageId: string");
    expect(source).toContain("pageId");
    expect(source).not.toContain("installPopupSchedule");
    expect(liveGate).toContain("installPopupSchedule");
    expect(source).toContain('import "../../styles/promotional-popup.css"');
    expect(liveGate).toContain('import("./promotional-popup.client")');
    expect(dialog).toContain('mode: "preview"');
    expect(dialog).toContain('mode: "live"');
  });
});
