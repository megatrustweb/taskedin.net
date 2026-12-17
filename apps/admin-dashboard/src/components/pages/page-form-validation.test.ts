import { describe, expect, it } from "vitest";

import { ApiClientError } from "../../lib/api-client";
import { createAdminTranslator } from "../../i18n/translator";
import type { PageFormValue } from "./page-form-values";
import {
  mapPageEditorFailure,
  resolvePageIssueTarget,
  validatePageForm
} from "./page-form-validation";

const valid: PageFormValue = {
  titleAr: "صفحة",
  titleEn: "Page",
  slugAr: "صفحة",
  slugEn: "page",
  templateId: "6efb6df1-c0e2-4dea-9084-48ad789e6814",
  status: "DRAFT",
  seo: {
    metaTitleAr: "",
    metaTitleEn: "",
    metaDescriptionAr: "",
    metaDescriptionEn: "",
    focusKeyphraseAr: "",
    focusKeyphraseEn: ""
  },
  openGraph: {
    titleAr: "",
    titleEn: "",
    descriptionAr: "",
    descriptionEn: "",
    imageMediaId: ""
  },
  canonicalUrlAr: "/ar/page",
  canonicalUrlEn: "/page",
  indexable: true
};

describe("validatePageForm", () => {
  it("validates required values in both hidden and visible authoring languages", () => {
    const issues = validatePageForm(
      { ...valid, titleAr: "", slugEn: "", templateId: "" },
      createAdminTranslator("en")
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fieldId: "page-title", fieldPath: "titleAr", language: "ar" }),
        expect.objectContaining({ fieldId: "page-slug", fieldPath: "slugEn", language: "en" }),
        expect.objectContaining({ fieldId: "page-template", fieldPath: "templateId" })
      ])
    );
  });

  it("validates canonical safety and backend metadata bounds", () => {
    const issues = validatePageForm(
      {
        ...valid,
        canonicalUrlEn: "javascript:alert(1)",
        seo: { ...valid.seo, metaTitleAr: "x".repeat(71), metaDescriptionEn: "x".repeat(321) },
        openGraph: { ...valid.openGraph, titleEn: "x".repeat(96) }
      },
      createAdminTranslator("en")
    );

    expect(issues.map((issue) => issue.fieldPath)).toEqual(
      expect.arrayContaining([
        "canonicalUrlEn",
        "seo.metaTitleAr",
        "seo.metaDescriptionEn",
        "openGraph.titleEn"
      ])
    );
  });
});

describe("mapPageEditorFailure", () => {
  it("maps slug conflicts and DTO title paths to stable bilingual controls", () => {
    const failure = mapPageEditorFailure(
      new ApiClientError("unsafe", 409, {
        code: "PAGE_SLUG_EXISTS",
        fields: { slugAr: true },
        issues: [{ code: "REQUIRED", path: "titleEn" }]
      }),
      "save",
      createAdminTranslator("en")
    );

    expect(failure.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fieldId: "page-slug", language: "ar" }),
        expect.objectContaining({ fieldId: "page-title", language: "en" })
      ])
    );
    expect(JSON.stringify(failure)).not.toContain("unsafe");
  });

  it("keeps publication Section issues actionable and safely localizes general failures", () => {
    const publication = mapPageEditorFailure(
      new ApiClientError("unsafe", 400, {
        issues: [
          {
            code: "REQUIRED",
            path: "contentAr.title",
            sectionId: "section-1"
          }
        ]
      }),
      "publish",
      createAdminTranslator("en")
    );
    expect(publication.issues[0]).toEqual(
      expect.objectContaining({
        fieldPath: "contentAr.title",
        language: "ar",
        panel: "composition",
        sectionId: "section-1"
      })
    );

    expect(
      mapPageEditorFailure(
        new ApiClientError("private", 403, {}),
        "save",
        createAdminTranslator("en")
      ).message
    ).toBe("You don't have permission to complete this action.");
    expect(
      mapPageEditorFailure(new TypeError("offline"), "save", createAdminTranslator("en")).message
    ).toContain("connect");
  });
});

describe("resolvePageIssueTarget", () => {
  it("routes Basic, Search, and Social fields to their disclosures", () => {
    expect(resolvePageIssueTarget("titleAr")).toEqual({
      fieldId: "page-title",
      language: "ar",
      panel: "basic"
    });
    expect(resolvePageIssueTarget("seo.metaTitleEn")?.panel).toBe("search");
    expect(resolvePageIssueTarget("openGraph.descriptionAr")?.panel).toBe("social");
  });
});
