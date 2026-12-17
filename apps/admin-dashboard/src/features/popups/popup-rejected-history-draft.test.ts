import { describe, expect, it } from "vitest";

import { createEmptyPopupForm } from "./popup-editor-state";
import {
  preserveRejectedPopupHistoryDraft,
  takeRejectedPopupHistoryDraft
} from "./popup-rejected-history-draft";

describe("rejected popup history drafts", () => {
  it("restores a rejected traversal draft exactly once", () => {
    const form = createEmptyPopupForm();
    form.name.en = "Unsaved popup name";

    preserveRejectedPopupHistoryDraft("popup-1", form);

    expect(takeRejectedPopupHistoryDraft("popup-1")).toEqual(form);
    expect(takeRejectedPopupHistoryDraft("popup-1")).toBeNull();
  });
});
