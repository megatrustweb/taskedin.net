import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BidiIsolate, BidiUrl } from "./bidi-isolate";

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

describe("BidiUrl", () => {
  it.each(["rtl", "ltr"])("keeps every parent before its child in %s", (dir) => {
    const path = "/ar/المدونة/الإدارة/الفريق-2026?فرع=مصر&عرض=1#مقدمة";
    const markup = renderToStaticMarkup(
      <div dir={dir}>
        <BidiUrl>{path}</BidiUrl>
      </div>
    );
    expect(markup).toContain('dir="ltr">/ar/<bdi dir="auto">المدونة</bdi>');
    expect(markup).toContain('/<bdi dir="auto">الإدارة</bdi>/<bdi dir="auto">الفريق-2026</bdi>');
    expect(markup).toContain('?<bdi dir="auto">فرع</bdi>=<bdi dir="auto">مصر</bdi>&amp;');
    expect(markup).toContain('#<bdi dir="auto">مقدمة</bdi>');
    expect(markup.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&")).toBe(path);
  });

  it("keeps encoded paths and link destinations intact, rendering unsafe text as text", () => {
    const href = "/%D8%A7/صفحة%2Fواحدة";
    const markup = renderToStaticMarkup(
      <a href={href}>
        <BidiUrl>{href + "?q=<img>"}</BidiUrl>
      </a>
    );
    expect(markup).toContain(`href="${href}"`);
    expect(markup).toContain('/%D8%A7/<bdi dir="auto">صفحة%2Fواحدة</bdi>?q=&lt;img&gt;');
  });
});
