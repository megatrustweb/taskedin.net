import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminDialogFrame, canDismissAdminDialog } from "./admin-dialog";

describe("AdminDialog", () => {
  it("renders labelled dialog content and footer actions", () => {
    const markup = renderToStaticMarkup(
      <AdminDialogFrame
        closeLabel="Close staff editor"
        description="Edit one staff account"
        footer={<button type="button">Save</button>}
        onClose={vi.fn()}
        title="Edit staff"
      >
        <input aria-label="Display name" data-dialog-autofocus />
      </AdminDialogFrame>
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain("Edit staff");
    expect(markup).toContain("Save");
  });

  it("blocks Escape and backdrop dismissal while a mutation is busy", () => {
    expect(canDismissAdminDialog({ isBusy: true, reason: "escape" })).toBe(false);
    expect(canDismissAdminDialog({ isBusy: true, reason: "backdrop" })).toBe(false);
    expect(canDismissAdminDialog({ isBusy: false, reason: "close-button" })).toBe(true);
  });
});
