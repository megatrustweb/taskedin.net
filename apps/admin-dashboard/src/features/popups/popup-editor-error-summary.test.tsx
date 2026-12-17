import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PopupEditorErrorSummary } from "./popup-editor-error-summary";

describe("PopupEditorErrorSummary", () => {
  it("uses the shared actionable summary while preserving safe conflict links", () => {
    const markup = renderToStaticMarkup(
      <PopupEditorErrorSummary
        conflicts={[
          {
            campaignId: "campaign-2",
            nameAr: "حملة أخرى",
            nameEn: "Another campaign"
          }
        ]}
        failure={{
          title: "Popup was not activated",
          message: "Review the highlighted fields.",
          issues: [
            {
              code: "POPUP_TARGET_CONFLICT",
              fieldId: "popup-target-pages",
              fieldPath: "targetPageIds",
              label: "Selected Pages",
              message: "Choose a different Page scope.",
              panel: "global",
              section: "global"
            }
          ]
        }}
        onIssue={vi.fn()}
      />
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('data-editor-issue-id="editor-issue-0"');
    expect(markup).toContain("targetPageIds");
    expect(markup).toContain('href="/popups/campaign-2"');
    expect(markup).toContain("Another campaign");
  });
});
