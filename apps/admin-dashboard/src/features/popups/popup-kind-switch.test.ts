import { defaultPopupLeadFormLabels } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import { createEmptyPopupForm, popupFormToWriteInput } from "./popup-editor-state";
import { switchPopupKind } from "./popup-kind-switch";

function populatedOffer() {
  const form = createEmptyPopupForm("OFFER");
  return {
    ...form,
    name: { ar: "حملة", en: "Campaign" },
    targetMode: "SELECTED_PAGES" as const,
    targetPageIds: ["page-1", "page-2"],
    delaySeconds: 7,
    priority: 12,
    sharedMediaId: "shared-media",
    mediaIdAr: "arabic-media",
    mediaIdEn: "english-media",
    headline: { ar: "عنوان", en: "Headline" },
    description: { ar: "وصف", en: "Description" },
    dismissLabel: { ar: "عدم الإظهار", en: "Don't show" },
    closeLabel: { ar: "إغلاق", en: "Close" },
    imageAlt: { ar: "صورة", en: "Image" },
    benefits: [{ id: "benefit-1", ar: "ميزة", en: "Benefit" }],
    ctaLabel: { ar: "اشترك", en: "Subscribe" },
    destination: { externalLinkKey: "subscription", link: "", pageId: "" },
    openInNewTab: true,
    contactLabels: {
      ...form.contactLabels,
      role: { ar: "دور مخصص", en: "Custom role" }
    }
  };
}

describe("switchPopupKind", () => {
  it("switches Offer to Contact while preserving every shared value and resetting variants", () => {
    const before = populatedOffer();
    const contact = switchPopupKind(before, "CONTACT_FORM");

    for (const key of [
      "name",
      "targetMode",
      "targetPageIds",
      "delaySeconds",
      "priority",
      "sharedMediaId",
      "mediaIdAr",
      "mediaIdEn",
      "headline",
      "description",
      "dismissLabel",
      "closeLabel",
      "imageAlt"
    ] as const) {
      expect(contact[key]).toEqual(before[key]);
    }
    expect(contact).toMatchObject({
      kind: "CONTACT_FORM",
      benefits: [],
      ctaLabel: { ar: "", en: "" },
      destination: { externalLinkKey: "", link: "", pageId: "" },
      openInNewTab: false
    });
    expect(contact.contactLabels.role).toEqual({
      ar: defaultPopupLeadFormLabels("ar").role,
      en: defaultPopupLeadFormLabels("en").role
    });

    const payload = popupFormToWriteInput(contact);
    expect(payload.kind).toBe("CONTACT_FORM");
    expect(payload.contentEn).not.toHaveProperty("benefits");
    expect(payload.contentEn).not.toHaveProperty("ctaLabel");
  });

  it("switches Contact back to a clean Offer without losing shared content", () => {
    const contact = switchPopupKind(populatedOffer(), "CONTACT_FORM");
    contact.contactLabels.submit = { ar: "أرسل", en: "Send" };
    const offer = switchPopupKind(contact, "OFFER");

    expect(offer.kind).toBe("OFFER");
    expect(offer.headline).toEqual(contact.headline);
    expect(offer.sharedMediaId).toBe("shared-media");
    expect(offer.benefits).toEqual([]);
    expect(offer.ctaLabel).toEqual({ ar: "", en: "" });
    expect(offer.destination).toEqual({ externalLinkKey: "", link: "", pageId: "" });
    expect(offer.openInNewTab).toBe(false);
    expect(offer.contactLabels.submit).toEqual({
      ar: defaultPopupLeadFormLabels("ar").submit,
      en: defaultPopupLeadFormLabels("en").submit
    });

    const payload = popupFormToWriteInput(offer);
    expect(payload.kind).toBe("OFFER");
    expect(payload.contentEn).not.toHaveProperty("formLabels");
  });

  it("returns the existing state when the kind is unchanged", () => {
    const form = populatedOffer();
    expect(switchPopupKind(form, "OFFER")).toBe(form);
  });
});
