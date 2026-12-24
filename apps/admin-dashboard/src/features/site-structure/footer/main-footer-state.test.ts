import { describe, expect, it, vi } from "vitest";
import type { FooterSection, MediaFile } from "../../../lib/types";
import {
  changedFooterSections,
  firstFooterPanel,
  footerIssue,
  footerPreviewDraft,
  footerPreviewMedia,
  replaceFooterSection,
  saveFooterChanges
} from "./main-footer-state";

const main: FooterSection = {
  id: "main",
  version: 9,
  ordering: 0,
  titleEn: "Current",
  titleAr: "الحالي",
  visibleInAr: true,
  visibleInEn: true,
  contentAr: { version: 1, brandDescription: { ar: "وصف", en: "Hidden" } },
  contentEn: { version: 1, brandDescription: { ar: "قديماً", en: "Description" } }
};
const policies: FooterSection = {
  ...main,
  id: "policies",
  ordering: 1,
  version: 2,
  contentAr: { placement: "policy", links: [{ label: "الخصوصية", url: "/privacy-policy" }] },
  contentEn: { placement: "policy", links: [{ label: "Privacy", url: "/privacy-policy" }] }
};
const baseline = [main, policies];

describe("main footer drafts", () => {
  it("previews valid channels while a new channel is unfinished and blocks the incomplete save", () => {
    const saved = { id: "help", url: "/help", label: "Help" };
    const items = [saved, { id: "new", url: "", label: "" }];
    const draft = [{ ...main, contentEn: { version: 1, floatingContact: { items } } }];
    const preview = footerPreviewDraft(draft, [], "en");
    expect(preview.footer[0]!.contentEn.floatingContact).toEqual({ items: [saved] });
    expect(footerIssue(draft, baseline)).toMatchObject({
      language: "en",
      panel: "floatingContact"
    });
    expect(items).toHaveLength(2);
  });
  it("preserves document formats, identities, versions and independent visibility", async () => {
    const change = { ...policies, visibleInAr: false };
    const next = replaceFooterSection(baseline, change);
    expect(changedFooterSections(next, baseline)).toEqual([change]);
    expect(changedFooterSections(replaceFooterSection(next, policies), baseline)).toEqual([]);
    expect(firstFooterPanel(policies)).toEqual({ id: "policies", panel: "links" });
    expect(firstFooterPanel(main)).toEqual({ id: "main", panel: "overview" });
    const update = vi.fn(async () => ({ ...change, version: 3 }));
    const result = await saveFooterChanges(next, baseline, update);
    expect(update).toHaveBeenCalledExactlyOnceWith("policies", {
      titleAr: policies.titleAr,
      titleEn: policies.titleEn,
      contentAr: policies.contentAr,
      contentEn: policies.contentEn,
      visibleInAr: false,
      visibleInEn: true,
      expectedVersion: 2
    });
    expect(result.accepted).toEqual(result.remaining);
    expect(result.accepted[1]?.version).toBe(3);
    expect(result.accepted[0]).toBe(main);
  });
  it("preflights all changed documents and routes invalid destinations to the right tools", () => {
    const broken = {
      ...policies,
      contentAr: { placement: "policy", links: [{ url: "javascript:alert(1)" }] }
    };
    expect(footerIssue([{ ...main, titleEn: "Revise" }, broken], baseline)).toEqual({
      id: "policies",
      language: "ar",
      panel: "links",
      row: 0
    });
    const invalid = {
      ...main,
      contentEn: {
        version: 1,
        socialLinks: [{ id: "new", externalLinkKey: "", label: { ar: "", en: "" } }]
      }
    };
    expect(footerIssue([invalid, policies], baseline)).toEqual({
      id: "main",
      language: "en",
      panel: "socialLinks",
      row: 0
    });
    const retained = { ...main, contentEn: { unsupported: "kept" } };
    expect(footerIssue([{ ...retained, titleEn: "Edit title" }], [retained])).toBeUndefined();
    expect(
      footerIssue([{ ...retained, contentEn: { unsupported: "changed" } }], [retained])
    ).toBeDefined();
  });
  it("retains failed drafts and never replays successfully saved sections", async () => {
    const next = [
      { ...main, visibleInEn: false },
      { ...policies, titleEn: "Legal" }
    ];
    const accepted = { ...next[0]!, version: 10 };
    const conflict = { status: 409 };
    const first = await saveFooterChanges(next, baseline, async (id) => {
      if (id === main.id) return accepted;
      throw conflict;
    });
    expect(first.failure?.error).toBe(conflict);
    expect(first.accepted).toEqual([accepted, policies]);
    expect(first.remaining).toEqual([accepted, next[1]]);
    const update = vi.fn(async () => ({ ...next[1]!, version: 3 }));
    const retry = await saveFooterChanges(first.remaining, first.accepted, update);
    expect(update).toHaveBeenCalledExactlyOnceWith(
      "policies",
      expect.objectContaining({ expectedVersion: 2 })
    );
    expect(changedFooterSections(retry.remaining, retry.accepted)).toHaveLength(0);
  });
  it("limits preview media to referenced approved public values from the selected language", () => {
    const raw = {
      id: "icon",
      category: "ICON",
      fileType: "IMAGE",
      publicUrl: "/uploads/icon.png",
      mimeType: "image/png",
      storageKey: "private",
      fileName: "internal"
    } as MediaFile;
    const image = footerPreviewMedia(raw);
    const pdf = footerPreviewMedia({
      ...raw,
      id: "pdf",
      fileType: "DOCUMENT",
      category: "COMPANY_PROFILE",
      mimeType: "application/pdf",
      publicUrl: "/uploads/profile.pdf"
    });
    expect(image?.url).toBe("/uploads/icon.png");
    expect(pdf?.url).toBe("/uploads/profile.pdf");
    expect(footerPreviewMedia({ ...raw, publicUrl: "javascript:alert(1)" })).toBeNull();
    const footer = [
      {
        ...main,
        contentAr: { version: 1, socialLinks: [{ iconMediaId: "icon" }] },
        contentEn: { version: 1, companyProfile: { mediaId: "pdf" } }
      }
    ];
    const selected = [image!, pdf!];
    expect(footerPreviewDraft(footer, selected, "ar")).toEqual({ footer, media: [image] });
    const custom = [
      {
        ...footer[0]!,
        contentAr: {
          version: 1,
          floatingContact: {
            items: [{ id: "support", label: "الدعم", url: "/support", iconMediaId: "icon" }]
          }
        }
      }
    ];
    expect(footerPreviewDraft(custom, selected, "ar")).toEqual({ footer: custom, media: [image] });
    expect(footerPreviewDraft(footer, selected, "en")).toEqual({ footer, media: [pdf] });
    expect(footerPreviewDraft(baseline, selected, "ar")).toEqual({ footer: baseline });
    expect(JSON.stringify(selected)).not.toMatch(/storageKey|fileName|private|internal/);
  });
});
