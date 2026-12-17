import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PopupGlobalSettings } from "./popup-global-settings";
import { createEmptyPopupForm } from "./popup-editor-state";

const options = {
  externalLinks: [],
  pages: [
    {
      id: "page-1",
      titleAr: "الرئيسية",
      titleEn: "Home",
      status: "PUBLISHED" as const,
      purpose: "HOME" as const
    }
  ]
};

describe("PopupGlobalSettings", () => {
  it("starts open for create and keeps all global campaign controls together", () => {
    const markup = renderToStaticMarkup(
      <PopupGlobalSettings
        conflictError={null}
        conflicts={[]}
        isCheckingConflicts={false}
        language="en"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onOpenChange={vi.fn()}
        open
        options={options}
        persisted={false}
        value={createEmptyPopupForm()}
      />
    );

    expect(markup).toContain(
      '<details class="page-data-disclosure" id="popup-global-settings" open=""'
    );
    expect(markup).toContain("Global settings");
    expect(markup).toContain("Internal name");
    expect(markup).toContain('id="popup-type"');
    expect(markup).toContain("Page scope");
    expect(markup).toContain('id="popup-delay"');
    expect(markup).toContain('min="0"');
    expect(markup).toContain('max="60"');
    expect(markup).toContain('id="popup-priority"');
    expect(markup).toContain("Priority");
  });

  it("renders a saved kind as read-only and can remain collapsed", () => {
    const markup = renderToStaticMarkup(
      <PopupGlobalSettings
        conflictError={null}
        conflicts={[]}
        isCheckingConflicts={false}
        language="en"
        onChange={vi.fn()}
        onLanguageChange={vi.fn()}
        onOpenChange={vi.fn()}
        open={false}
        options={options}
        persisted
        value={createEmptyPopupForm("CONTACT_FORM")}
      />
    );

    expect(markup).not.toContain(
      '<details class="page-data-disclosure" id="popup-global-settings" open=""'
    );
    expect(markup).toContain("Contact form campaign");
    expect(markup).toContain("The popup type is fixed.");
    expect(markup).not.toContain('<select id="popup-type"');
  });
});
