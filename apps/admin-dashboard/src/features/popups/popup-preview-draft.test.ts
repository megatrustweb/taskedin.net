import { describe, expect, it } from "vitest";

import { createEmptyPopupForm } from "./popup-editor-state";
import { loadPopupPreviewDraft, savePopupPreviewDraft } from "./popup-preview-draft";

function storage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    }
  };
}

function validForm() {
  const form = createEmptyPopupForm();
  form.name = { ar: "عرض", en: "Offer" };
  form.headline = { ar: "عرض", en: "Offer" };
  form.imageAlt = { ar: "صورة", en: "Image" };
  form.sharedMediaId = "media-1";
  return form;
}

describe("popup preview drafts", () => {
  it("round-trips a validated current form only for the matching campaign revision", () => {
    const target = storage();
    const form = validForm();
    expect(savePopupPreviewDraft("campaign-1", 2, form, target)).toBe(true);
    expect(loadPopupPreviewDraft("campaign-1", 2, target)).toEqual(form);
    expect(loadPopupPreviewDraft("campaign-1", 2, target)).toBeNull();
    expect(loadPopupPreviewDraft("campaign-1", 3, target)).toBeNull();
  });

  it("ignores malformed browser state", () => {
    const target = storage();
    target.setItem("taskedin:popup-preview:campaign-1:r1", '{"form":{"headline":null}}');
    expect(loadPopupPreviewDraft("campaign-1", 1, target)).toBeNull();
  });

  it("round-trips contact drafts and rejects mismatched variant data", () => {
    const target = storage();
    const contact = createEmptyPopupForm("CONTACT_FORM");
    contact.name = { ar: "تواصل", en: "Contact" };
    contact.headline = { ar: "تواصل", en: "Contact" };
    contact.imageAlt = { ar: "تواصل", en: "Contact" };
    contact.sharedMediaId = "media-1";
    contact.contactLabels.submit = { ar: "إرسال", en: "Send" };
    expect(savePopupPreviewDraft("contact-1", 1, contact, target)).toBe(true);
    expect(loadPopupPreviewDraft("contact-1", 1, target)).toEqual(contact);

    target.setItem(
      "taskedin:popup-preview:contact-2:r1",
      JSON.stringify({ form: { ...contact, kind: "UNKNOWN" }, savedAt: Date.now() })
    );
    expect(loadPopupPreviewDraft("contact-2", 1, target)).toBeNull();
  });
});
