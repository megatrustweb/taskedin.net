import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import {
  boundedDirtySourceLabels,
  isDialogBackdropDismissal,
  UnsavedChangesDialog
} from "./unsaved-changes-dialog";

const sources = Array.from({ length: 6 }, (_, index) => ({
  id: `source-${index}`,
  label: `Draft ${index + 1}`,
  dirty: true
}));

describe("UnsavedChangesDialog", () => {
  it("makes Keep editing the initial action and exposes only the two approved actions", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <UnsavedChangesDialog dirtySources={sources} onDiscard={vi.fn()} onKeepEditing={vi.fn()} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('role="alertdialog"');
    expect(markup).toMatch(/<button[^>]*autofocus=""[^>]*>Keep editing<\/button>/);
    expect(markup).toContain("Discard changes &amp; leave");
    expect(markup).not.toContain("Save &amp; leave");
    expect(markup).toContain("Draft 4");
    expect(markup).not.toContain("Draft 5</li>");
    expect(markup).toContain("2 more changed areas");
  });

  it("bounds source labels and treats only the backdrop itself as dismissal", () => {
    expect(boundedDirtySourceLabels(sources)).toEqual({
      labels: ["Draft 1", "Draft 2", "Draft 3", "Draft 4"],
      remaining: 2
    });
    const backdrop = {};
    expect(isDialogBackdropDismissal(backdrop, backdrop)).toBe(true);
    expect(isDialogBackdropDismissal({}, backdrop)).toBe(false);
  });
});
