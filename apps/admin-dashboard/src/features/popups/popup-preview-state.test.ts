import { describe, expect, it } from "vitest";

import type { ExternalLink, MediaFile } from "../../lib/types";
import { createEmptyPopupForm } from "./popup-editor-state";
import { popupFormToPreview } from "./popup-preview-state";

const media = (id: string, overrides: Partial<MediaFile> = {}): MediaFile => ({
  id,
  storageProvider: "local",
  storageKey: `${id}.webp`,
  fileName: `${id}.webp`,
  publicUrl: `/uploads/${id}.webp`,
  mimeType: "image/webp",
  fileSize: 100,
  width: 1200,
  height: 900,
  category: "IMAGE",
  fileType: "IMAGE",
  createdAt: "2026-09-28T00:00:00.000Z",
  updatedAt: "2026-09-28T00:00:00.000Z",
  ...overrides
});

const externalLink = (overrides: Partial<ExternalLink> = {}): ExternalLink => ({
  id: "external-1",
  key: "subscription",
  type: "SUBSCRIPTION",
  url: "https://example.test/subscribe",
  status: "ACTIVE",
  openInNewTab: true,
  visibleInAr: true,
  visibleInEn: true,
  ordering: 0,
  ...overrides
});

function validForm() {
  const form = createEmptyPopupForm();
  form.name = { ar: "عرض", en: "Offer" };
  form.headline = {
    ar: "عرض <highlight>خاص</highlight>",
    en: "A <highlight>special</highlight> offer"
  };
  form.description = { ar: "وصف", en: "Description" };
  form.dismissLabel = { ar: "عدم الإظهار", en: "Don't show again" };
  form.closeLabel = { ar: "إغلاق", en: "Close" };
  form.imageAlt = { ar: "صورة العرض", en: "Offer image" };
  form.sharedMediaId = "shared";
  form.benefits = [{ id: "benefit-1", ar: "ميزة", en: "Benefit" }];
  return form;
}

describe("popupFormToPreview", () => {
  it("resolves localized current form content and locale media without mutating the form", () => {
    const form = validForm();
    form.mediaIdAr = "arabic";
    const before = structuredClone(form);

    const preview = popupFormToPreview({
      campaignId: "campaign-1",
      defaultLanguage: "ar",
      externalLinks: [],
      form,
      language: "ar",
      media: [media("shared"), media("arabic")],
      pages: [],
      publicRevision: 2
    });

    expect(preview).toMatchObject({
      id: "campaign-1",
      publicRevision: 2,
      content: { headline: "عرض <highlight>خاص</highlight>", imageAlt: "صورة العرض" },
      media: { id: "arabic", altText: "صورة العرض" }
    });
    expect(form).toEqual(before);
  });

  it("resolves published nested Page and active External Link destinations", () => {
    const form = validForm();
    form.ctaLabel = { ar: "اشترك", en: "Subscribe" };
    form.destination = { externalLinkKey: "", link: "", pageId: "pricing" };
    const pages = [
      {
        id: "product",
        parentId: null,
        purpose: "STANDARD",
        slugAr: "المنتج",
        slugEn: "product",
        status: "PUBLISHED"
      },
      {
        id: "pricing",
        parentId: "product",
        purpose: "PRICING",
        slugAr: "الأسعار",
        slugEn: "pricing",
        status: "PUBLISHED"
      }
    ] as const;

    expect(
      popupFormToPreview({
        campaignId: "campaign-1",
        defaultLanguage: "ar",
        externalLinks: [],
        form,
        language: "en",
        media: [media("shared")],
        pages,
        publicRevision: 1
      }).cta
    ).toEqual({ href: "/en/product/pricing", openInNewTab: false });

    form.destination = { externalLinkKey: "subscription", link: "", pageId: "" };
    form.openInNewTab = true;
    expect(
      popupFormToPreview({
        campaignId: "campaign-1",
        defaultLanguage: "ar",
        externalLinks: [externalLink()],
        form,
        language: "en",
        media: [media("shared")],
        pages,
        publicRevision: 1
      }).cta
    ).toEqual({ href: "https://example.test/subscribe", openInNewTab: true });
  });

  it("rejects preview resources that the public projection cannot safely render", () => {
    const form = validForm();
    expect(() =>
      popupFormToPreview({
        campaignId: "campaign-1",
        defaultLanguage: "ar",
        externalLinks: [],
        form,
        language: "en",
        media: [media("shared", { category: "DOCUMENT" })],
        pages: [],
        publicRevision: 1
      })
    ).toThrow(/image/i);
  });

  it("projects strict lead labels with no request types or CTA", () => {
    const form = createEmptyPopupForm("CONTACT_FORM");
    form.name = { ar: "تواصل", en: "Contact" };
    form.headline = { ar: "تواصل معنا", en: "Contact us" };
    form.description = { ar: "أرسل طلبك", en: "Send your request" };
    form.imageAlt = { ar: "تواصل", en: "Contact" };
    form.sharedMediaId = "shared";
    form.contactLabels.submit = { ar: "إرسال", en: "Send" };
    const preview = popupFormToPreview({
      campaignId: "campaign-contact",
      defaultLanguage: "ar",
      externalLinks: [],
      form,
      language: "en",
      media: [media("shared")],
      pages: [],
      publicRevision: 1
    });

    expect(preview).toMatchObject({
      kind: "CONTACT_FORM",
      content: { formLabels: { version: 1, submit: "Send" } },
      cta: null
    });
    expect(preview).not.toHaveProperty("requestTypes");
  });

  it("keeps contact preview independent from service-request resources", () => {
    const form = createEmptyPopupForm("CONTACT_FORM");
    form.name = { ar: "تواصل", en: "Contact" };
    form.headline = { ar: "تواصل", en: "Contact" };
    form.imageAlt = { ar: "تواصل", en: "Contact" };
    form.sharedMediaId = "shared";
    expect(
      popupFormToPreview({
        campaignId: "campaign-contact",
        defaultLanguage: "ar",
        externalLinks: [],
        form,
        language: "en",
        media: [media("shared")],
        pages: [],
        publicRevision: 1
      })
    ).toMatchObject({ kind: "CONTACT_FORM", cta: null });
  });
});
