import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BidiIsolate } from "./bidi-isolate";

describe("BidiIsolate", () => {
  it.each([
    "admin@example.test",
    "https://taskedin.example/ar?ref=لوحة",
    "feature-detail",
    "ckz123-page-id",
    "عرض-2026.pdf",
    "application/pdf"
  ])("isolates technical value %s as LTR", (value) => {
    const markup = renderToStaticMarkup(<BidiIsolate kind="technical">{value}</BidiIsolate>);
    expect(markup).toContain('class="admin-bidi-isolate"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain(value.replaceAll("&", "&amp;"));
  });

  it("lets mixed authored content resolve direction from its own first strong character", () => {
    const markup = renderToStaticMarkup(
      <BidiIsolate kind="authored">تقرير Q3 — Taskedin</BidiIsolate>
    );
    expect(markup).toContain('dir="auto"');
    expect(markup).toContain("تقرير Q3 — Taskedin");
  });
});
