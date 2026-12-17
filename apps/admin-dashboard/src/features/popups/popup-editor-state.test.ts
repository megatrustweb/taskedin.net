import {
  defaultPopupLeadFormLabels,
  defaultServiceRequestFormLabels
} from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import {
  addPopupBenefit,
  createEmptyPopupForm,
  isPopupFormDirty,
  movePopupBenefit,
  popupDetailToForm,
  popupFormToWriteInput,
  removePopupBenefit,
  updatePopupBenefit
} from "./popup-editor-state";
import { loadPopupEditorData } from "./popup-editor-load";
import type { PopupCampaignDetail, PopupTypeDefaults } from "./types";
import { popupTypeSnapshot, selectNewPopupType } from "./popup-types-state";

type OfferDetail = Extract<PopupCampaignDetail, { kind: "OFFER" }>;

function detail(): OfferDetail {
  return {
    id: "popup-1",
    kind: "OFFER",
    nameAr: "حملة",
    nameEn: "Campaign",
    status: "DRAFT",
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    priority: 5,
    delayMs: 3000,
    contentAr: {
      headline: "عنوان",
      description: "وصف",
      benefits: [{ id: "one", text: "ميزة" }],
      ctaLabel: "اشترك",
      dismissLabel: "لا تظهر",
      closeLabel: "إغلاق",
      imageAlt: "صورة"
    },
    contentEn: {
      headline: "Headline",
      description: "Description",
      benefits: [{ id: "one", text: "Benefit" }],
      ctaLabel: "Subscribe",
      dismissLabel: "Don't show",
      closeLabel: "Close",
      imageAlt: "Image"
    },
    config: {
      destination: { kind: "url", url: "https://example.com/trial" },
      openInNewTab: true,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    sharedMediaId: "media-shared",
    mediaIdAr: null,
    mediaIdEn: null,
    publicRevision: 1,
    version: 2,
    activatedAt: null,
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-02T00:00:00.000Z"
  };
}

describe("popup editor state", () => {
  it("loads page-only editors without requesting private catalogues or dropping references", async () => {
    const current = detail();
    current.config.destination = { kind: "external", externalLinkKey: "free_trial" };
    const optional = vi.fn().mockRejectedValue(new Error("No catalogue access"));
    const types = vi.fn().mockResolvedValue({ items: [] });
    const api = {
      popups: { get: vi.fn().mockResolvedValue(current), types },
      pageOptions: vi.fn().mockResolvedValue([]),
      mediaOptions: optional,
      siteSettings: optional,
      externalLinks: optional
    } as unknown as Parameters<typeof loadPopupEditorData>[0];
    const access = { media: false, links: false, settings: false };
    const existing = await loadPopupEditorData(api, access, current.id);
    await loadPopupEditorData(api, access);
    expect(optional).not.toHaveBeenCalled();
    expect(types).toHaveBeenCalledTimes(1);
    expect(existing.previewResources.access).toEqual(access);
    if (!existing.detail) throw new Error("Expected campaign detail");
    const form = popupDetailToForm(existing.detail);
    const write = popupFormToWriteInput({ ...form, delaySeconds: 4 });
    expect(write.sharedMediaId).toBe(current.sharedMediaId);
    expect(write.config).toMatchObject({ destination: current.config.destination });
  });
  it.each([
    ["HALFWAY", 50],
    ["NEAR_END", 90],
    ["CUSTOM", 71]
  ] as const)("round trips a %s trigger without losing delay", (triggerMode, scrollPercent) => {
    const form = { ...popupDetailToForm(detail()), triggerMode, scrollPercent };
    const write = popupFormToWriteInput(form);
    expect(write.config.trigger).toEqual({ type: "SCROLL", percent: scrollPercent });
    expect(popupDetailToForm(write)).toMatchObject({ triggerMode, scrollPercent, delaySeconds: 3 });
    expect(popupFormToWriteInput({ ...form, triggerMode: "DELAY" }).config.trigger).toBeUndefined();
  });

  it.each([0, 101, 2.5, Number.NaN])("rejects invalid custom percent %s", (scrollPercent) => {
    expect(() =>
      popupFormToWriteInput({
        ...popupDetailToForm(detail()),
        triggerMode: "CUSTOM",
        scrollPercent
      })
    ).toThrow();
  });

  it("prevents an invalid hidden delay from blocking a scroll trigger", () => {
    const form = { ...popupDetailToForm(detail()), delaySeconds: 91 };
    expect(() => popupFormToWriteInput(form)).toThrow();
    const write = popupFormToWriteInput({ ...form, triggerMode: "HALFWAY" });
    expect(write.delayMs).toBe(3000);
    expect(write.config.trigger).toEqual({ type: "SCROLL", percent: 50 });
  });

  it("loads saved defaults into fresh drafts, keeping type-specific edits separate", () => {
    const defaults = popupFormToWriteInput({
      ...popupDetailToForm(detail()),
      triggerMode: "NEAR_END"
    });
    const types: PopupTypeDefaults[] = [
      { kind: "OFFER", version: 3, defaults },
      { kind: "CONTACT_FORM", version: 0, defaults: null }
    ];
    const first = popupTypeSnapshot(types, "OFFER");
    expect(first).toMatchObject({ triggerMode: "NEAR_END", name: { ar: "حملة", en: "Campaign" } });
    first.headline.en = "Different";
    expect(popupTypeSnapshot(types, "OFFER").headline.en).toBe("Headline");
    const contact = selectNewPopupType(types, { ...first, kind: "CONTACT_FORM" });
    expect(contact).toMatchObject({
      kind: "CONTACT_FORM",
      name: { ar: "", en: "" },
      triggerMode: "DELAY",
      sharedMediaId: ""
    });
    expect(selectNewPopupType(types, createEmptyPopupForm()).headline.en).toBe("Headline");
    expect(() => popupTypeSnapshot([], "OFFER")).toThrow();
  });

  it("creates complete offer and contact defaults with independent bilingual labels", () => {
    const offer = createEmptyPopupForm();
    const contact = createEmptyPopupForm("CONTACT_FORM");

    expect(offer.kind).toBe("OFFER");
    expect(contact.kind).toBe("CONTACT_FORM");
    expect(contact.contactLabels.firstName).toEqual({ ar: "الاسم الأول", en: "First name" });
    expect(Object.keys(contact.contactLabels)).toHaveLength(19);
  });

  it("round-trips independently authored Arabic and English values", () => {
    const form = popupDetailToForm(detail());
    expect(form.headline).toEqual({ ar: "عنوان", en: "Headline" });
    expect(form.description).toEqual({ ar: "وصف", en: "Description" });
    expect(popupFormToWriteInput(form)).toMatchObject({
      contentAr: { headline: "عنوان", benefits: [{ id: "one", text: "ميزة" }] },
      contentEn: { headline: "Headline", benefits: [{ id: "one", text: "Benefit" }] },
      config: { destination: { kind: "url", url: "https://example.com/trial" } }
    });
  });

  it("adds, edits, reorders, and removes synchronized stable benefit rows", () => {
    let form = addPopupBenefit(createEmptyPopupForm(), "first");
    form = addPopupBenefit(form, "second");
    form = updatePopupBenefit(form, "first", "ar", "الأولى");
    form = updatePopupBenefit(form, "first", "en", "First");
    form = movePopupBenefit(form, "second", -1);
    expect(form.benefits.map(({ id }) => id)).toEqual(["second", "first"]);
    expect(form.benefits[1]).toEqual({ id: "first", ar: "الأولى", en: "First" });
    expect(removePopupBenefit(form, "second").benefits.map(({ id }) => id)).toEqual(["first"]);
  });

  it("serializes through the strict shared schema and detects dirtiness", () => {
    const form = popupDetailToForm(detail());
    expect(isPopupFormDirty(form, form)).toBe(false);
    expect(isPopupFormDirty({ ...form, priority: 6 }, form)).toBe(true);
    expect(() => popupFormToWriteInput({ ...form, delaySeconds: 61 })).toThrow();
    expect(() =>
      popupFormToWriteInput({
        ...form,
        destination: { externalLinkKey: "", link: "javascript:alert(1)", pageId: "" }
      })
    ).toThrow();
  });

  it("round-trips contact labels exactly and excludes fields from the inactive variant", () => {
    const labelsAr = { ...defaultPopupLeadFormLabels("ar"), submit: "أرسل الآن" };
    const labelsEn = { ...defaultPopupLeadFormLabels("en"), submit: "Send it now" };
    const common = {
      headline: "Contact",
      description: "Description",
      dismissLabel: "Dismiss",
      closeLabel: "Close",
      imageAlt: "Contact image"
    };
    const contact: PopupCampaignDetail = {
      ...detail(),
      kind: "CONTACT_FORM",
      contentAr: { ...common, formLabels: labelsAr },
      contentEn: { ...common, formLabels: labelsEn },
      config: {
        destination: null,
        openInNewTab: false,
        closeOnBackdrop: true,
        closeOnEscape: true
      }
    };
    const form = popupDetailToForm(contact);
    const serialized = popupFormToWriteInput(form);

    expect(form.contactLabels.submit).toEqual({ ar: "أرسل الآن", en: "Send it now" });
    expect(serialized.kind).toBe("CONTACT_FORM");
    if (serialized.kind !== "CONTACT_FORM") throw new Error("Expected contact popup.");
    expect(serialized.contentAr.formLabels).toEqual(labelsAr);
    expect(serialized.contentAr.formLabels.version).toBe(1);
    expect(serialized.contentEn).not.toHaveProperty("benefits");
    expect(serialized.contentEn).not.toHaveProperty("ctaLabel");

    const offer = popupFormToWriteInput(popupDetailToForm(detail()));
    expect(offer.contentEn).not.toHaveProperty("formLabels");
  });

  it("normalizes exact legacy API details once and emits only strict lead labels", () => {
    const common = {
      headline: "Contact",
      description: "Description",
      dismissLabel: "Dismiss",
      closeLabel: "Close",
      imageAlt: "Contact image"
    };
    const legacy = {
      ...detail(),
      kind: "CONTACT_FORM",
      contentAr: { ...common, formLabels: defaultServiceRequestFormLabels("ar") },
      contentEn: { ...common, formLabels: defaultServiceRequestFormLabels("en") },
      config: {
        destination: null,
        openInNewTab: false,
        closeOnBackdrop: true,
        closeOnEscape: true
      }
    } as unknown as PopupCampaignDetail;

    const serialized = popupFormToWriteInput(popupDetailToForm(legacy));
    if (serialized.kind !== "CONTACT_FORM") throw new Error("Expected contact popup.");
    expect(serialized.contentEn.formLabels).toMatchObject({
      version: 1,
      firstName: "First name",
      phone: "Phone Number"
    });
    expect(serialized.contentEn.formLabels).not.toHaveProperty("requestType");
  });

  it("rejects persisted kind mutation and tracks contact-label changes in either locale", () => {
    const saved = createEmptyPopupForm("CONTACT_FORM");
    const changed = {
      ...saved,
      contactLabels: {
        ...saved.contactLabels,
        submit: { ...saved.contactLabels.submit, ar: "أرسل الآن" }
      }
    };

    expect(isPopupFormDirty(changed, saved)).toBe(true);
    expect(() => popupFormToWriteInput({ ...saved, kind: "OFFER" }, "CONTACT_FORM")).toThrow(
      /type/i
    );
  });

  it("serializes active campaign name edits without lifecycle fields", () => {
    const form = popupDetailToForm({ ...detail(), status: "ACTIVE" });
    form.name.en = "Renamed campaign";
    const input = popupFormToWriteInput(form, "OFFER");
    expect(input.nameEn).toBe("Renamed campaign");
    expect(input).not.toHaveProperty("status");
    expect(input).not.toHaveProperty("publicRevision");
  });
});
