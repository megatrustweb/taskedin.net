import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { EditorErrorSummary } from "./editor-error-summary";

describe("EditorErrorSummary", () => {
  it("renders actionable duplicate issues as uniquely identified buttons", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <EditorErrorSummary
          failure={{
            title: "Page was not saved",
            message: "Review the highlighted fields.",
            issues: [
              { code: "REQUIRED", fieldId: "page-title", message: "Enter a title." },
              { code: "REQUIRED", fieldId: "page-title", message: "Enter a title." }
            ]
          }}
          onIssue={vi.fn()}
        />
      </AdminI18nTestProvider>
    );

    expect(markup.match(/<button/g)).toHaveLength(2);
    expect(markup).toContain('data-editor-issue-id="editor-issue-0"');
    expect(markup).toContain('data-editor-issue-id="editor-issue-1"');
    expect(markup).toContain("2 issues need attention");
  });

  it("marks a non-actionable failure as the focus fallback and renders safe children", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <EditorErrorSummary
          failure={{
            title: "تعذر الحفظ",
            message: "تحقق من اتصالك ثم حاول مرة أخرى.",
            issues: []
          }}
          onIssue={vi.fn()}
        >
          <a href="/popups/safe-id">الحملة المتعارضة</a>
        </EditorErrorSummary>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('tabindex="-1"');
    expect(markup).toContain('data-editor-summary-focus="true"');
    expect(markup).toContain("/popups/safe-id");
  });
});
