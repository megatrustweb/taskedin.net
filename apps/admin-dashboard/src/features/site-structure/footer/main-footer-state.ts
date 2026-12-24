import {
  floatingContactItemSchema,
  legacyPublicFooterContentSchema,
  publicFooterContentSchema,
  resolvePublicMedia,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import type { FooterSection, MediaFile } from "../../../lib/types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { compositionPreviewImage } from "../../page-builder/composition-editor/composition-media";
import { footerRows, type FooterLanguage } from "./footer-state";

export type FooterPanelKey =
  | "overview"
  | "navigationGroups"
  | "policyGroups"
  | "socialLinks"
  | "floatingContact"
  | "platformLinks"
  | "links";

export interface FooterTarget {
  id: string;
  panel: FooterPanelKey;
}

export interface FooterIssue extends FooterTarget {
  language: FooterLanguage;
  row?: number;
}

export function footerDocument(section: FooterSection, language: FooterLanguage) {
  return language === "ar" ? section.contentAr : section.contentEn;
}

export function firstFooterPanel(section: FooterSection): FooterTarget {
  return {
    id: section.id,
    panel:
      section.contentAr.placement === "policy" || section.contentEn.placement === "policy"
        ? "links"
        : "overview"
  };
}

function panelForIssue(field: PropertyKey | undefined, structured: boolean): FooterPanelKey {
  if (!structured) return "links";
  switch (field) {
    case "navigationGroups":
    case "policyGroups":
    case "socialLinks":
    case "floatingContact":
    case "platformLinks":
      return field;
    default:
      return "overview";
  }
}

// Validate the full draft before the first request. An untouched retained document
// is passed through as required by the existing section endpoint.
export function footerIssue(
  draft: readonly FooterSection[],
  baseline: readonly FooterSection[]
): FooterIssue | undefined {
  for (const section of draft) {
    const saved = baseline.find((item) => item.id === section.id);
    if (!saved) throw new Error("Unknown footer section");
    for (const language of ["ar", "en"] as const) {
      const doc = footerDocument(section, language);
      if (sameEditorBaseline(doc, footerDocument(saved, language))) continue;
      const structured = doc.version === 1;
      const result = (
        structured ? publicFooterContentSchema : legacyPublicFooterContentSchema
      ).safeParse(doc);
      if (!result.success) {
        const [field, row] = result.error.issues[0]?.path ?? [];
        return {
          id: section.id,
          language,
          panel: panelForIssue(field, structured),
          ...(typeof row === "number" && { row })
        };
      }
    }
  }
}

function updatePayload(section: FooterSection, version: number) {
  const { titleAr, titleEn, contentAr, contentEn, visibleInAr, visibleInEn } = section;
  return {
    titleAr,
    titleEn,
    contentAr,
    contentEn,
    visibleInAr,
    visibleInEn,
    expectedVersion: version
  };
}

export function changedFooterSections(draft: FooterSection[], baseline: FooterSection[]) {
  return draft.filter((section, index) => !sameEditorBaseline(section, baseline[index]));
}

export function replaceFooterSection(sections: FooterSection[], item: FooterSection) {
  return sections.map((section) => (section.id === item.id ? item : section));
}

// The API commits each section independently. A retry must skip accepted rows
// and continue with the original version of the failed and outstanding rows.
export async function saveFooterChanges(
  draft: FooterSection[],
  baseline: FooterSection[],
  update: (id: string, payload: ReturnType<typeof updatePayload>) => Promise<FooterSection>
) {
  let accepted = baseline;
  let remaining = draft;
  for (const section of changedFooterSections(draft, baseline)) {
    const saved = baseline.find((item) => item.id === section.id);
    try {
      if (!saved) throw new Error("Unknown footer section");
      const result = await update(section.id, updatePayload(section, saved.version));
      accepted = replaceFooterSection(accepted, result);
      remaining = replaceFooterSection(remaining, result);
    } catch (error) {
      return { accepted, remaining, failure: { error, section } };
    }
  }
  return { accepted, remaining };
}

export function footerPreviewMedia(item: MediaFile): PublicMedia | null {
  if (
    item.fileType === "DOCUMENT" &&
    item.mimeType === "application/pdf" &&
    ["PDF", "COMPANY_PROFILE"].includes(item.category)
  ) {
    return resolvePublicMedia({
      id: item.id,
      url: item.publicUrl,
      mimeType: item.mimeType,
      altTextAr: item.altTextAr ?? "",
      altTextEn: item.altTextEn ?? ""
    }).data;
  }
  return compositionPreviewImage(item, ["IMAGE", "ICON", "LOGO"]);
}

// Exclude unfinished channels only from the preview. The complete draft still
// goes through footerIssue before save, including the other language.
function previewContent(doc: FooterSection["contentAr"]) {
  const dock = doc.floatingContact;
  if (!dock || typeof dock !== "object" || Array.isArray(dock) || !Array.isArray(dock.items))
    return doc;
  const items = dock.items.filter((item) => floatingContactItemSchema.safeParse(item).success);
  return items.length === dock.items.length ? doc : { ...doc, floatingContact: { ...dock, items } };
}

export function footerPreviewDraft(
  draft: FooterSection[],
  selected: PublicMedia[],
  language: FooterLanguage
) {
  const footer = draft.map((section) => ({
    ...section,
    contentAr: previewContent(section.contentAr),
    contentEn: previewContent(section.contentEn)
  }));
  if (!selected.length) return { footer };
  const ids = new Set<string>();
  for (const section of footer) {
    const document = footerDocument(section, language);
    const dock = document.floatingContact;
    const items = dock && typeof dock === "object" && !Array.isArray(dock) ? dock.items : undefined;
    for (const group of [document.socialLinks, document.platformLinks, items]) {
      for (const row of footerRows(group)) {
        if (typeof row.iconMediaId === "string") ids.add(row.iconMediaId);
      }
    }
    const pdf = document.companyProfile;
    if (pdf && typeof pdf === "object" && !Array.isArray(pdf) && typeof pdf.mediaId === "string") {
      ids.add(pdf.mediaId);
    }
  }
  const media = selected.filter((item) => ids.has(item.id));
  return media.length ? { footer, media } : { footer };
}
