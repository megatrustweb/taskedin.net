import { describe, expect, it } from "vitest";

import { ApiClientError } from "../../lib/api-client";
import {
  mapPopupValidationIssues,
  readPopupEditorFailure,
  readPopupTargetConflicts
} from "./popup-editor-errors";

describe("readPopupTargetConflicts", () => {
  it("accepts only the stable safe conflict payload", () => {
    expect(
      readPopupTargetConflicts(
        new ApiClientError("Conflict", 409, {
          code: "POPUP_TARGET_CONFLICT",
          conflicts: [
            {
              campaignId: "campaign-1",
              nameAr: "حملة",
              nameEn: "Campaign",
              overlappingPageIds: ["page-1", 2]
            }
          ]
        })
      )
    ).toEqual([
      {
        campaignId: "campaign-1",
        nameAr: "حملة",
        nameEn: "Campaign",
        overlappingPageIds: ["page-1"]
      }
    ]);
    expect(readPopupTargetConflicts(new Error("Conflict"))).toEqual([]);
    expect(
      readPopupTargetConflicts(
        new ApiClientError("Conflict", 409, { code: "OTHER", conflicts: [] })
      )
    ).toEqual([]);
  });
});

describe("mapPopupValidationIssues", () => {
  it("rejects unsafe or oversized field paths before they reach the summary", () => {
    expect(
      mapPopupValidationIssues([
        { code: "INVALID", path: "contentEn.<script>" },
        { code: "INVALID", path: `contentEn.${"x".repeat(241)}` }
      ])
    ).toEqual([]);
  });

  it("maps bilingual global, content, benefit, lead, media, and action paths", () => {
    const issues = mapPopupValidationIssues([
      { path: "nameAr", message: "String must contain at least 1 character(s)" },
      { path: "contentEn.headline", message: "Required" },
      { path: "contentAr.benefits.1.text", message: "Required" },
      { path: "contentAr.formLabels.role", message: "Required" },
      { path: "targetPageIds", message: "Array must contain at least 1 element(s)" },
      { path: "delayMs", message: "Number must be less than or equal to 60000" },
      { path: "contentEn.imageAlt", message: "Required" },
      { path: "contentAr.ctaLabel", message: "Required" },
      { path: "config.destination", message: "Invalid input" }
    ]);

    expect(issues).toEqual([
      expect.objectContaining({
        code: "INVALID",
        fieldPath: "nameAr",
        section: "global",
        fieldId: "popup-name",
        label: "Arabic internal name",
        language: "ar"
      }),
      expect.objectContaining({
        fieldPath: "contentEn.headline",
        section: "content",
        fieldId: "popup-headline",
        label: "English headline",
        message: "Enter a headline.",
        language: "en"
      }),
      expect.objectContaining({
        section: "benefits",
        fieldId: "popup-benefit-1",
        label: "Arabic benefit 2"
      }),
      expect.objectContaining({
        section: "lead-form",
        fieldId: "popup-lead-role",
        label: "Arabic role label",
        message: "Enter a label."
      }),
      expect.objectContaining({
        section: "global",
        fieldId: "popup-target-pages",
        label: "Selected Pages",
        message: "Choose at least one published Page."
      }),
      expect.objectContaining({
        section: "global",
        fieldId: "popup-delay",
        label: "Appearance delay",
        message: "Enter a delay from 0 to 60 seconds."
      }),
      expect.objectContaining({ section: "media", fieldId: "popup-image-alt" }),
      expect.objectContaining({ section: "action", fieldId: "popup-cta-label" }),
      expect.objectContaining({ section: "action", fieldId: "popup-cta-destination" })
    ]);
    expect(JSON.stringify(issues)).not.toContain("String must contain");
    expect(JSON.stringify(issues)).not.toContain("readiness");
  });
});

describe("readPopupEditorFailure", () => {
  it("uses the real operation and mapped server issues", () => {
    const failure = readPopupEditorFailure(
      new ApiClientError("Invalid popup", 400, {
        code: "POPUP_VALIDATION_FAILED",
        issues: [{ path: "contentEn.headline", message: "Required" }]
      }),
      "create"
    );

    expect(failure).toEqual({
      title: "Popup was not created",
      message: "Review the highlighted fields and try again.",
      issues: [
        expect.objectContaining({
          code: "INVALID",
          fieldId: "popup-headline",
          fieldPath: "contentEn.headline",
          language: "en",
          label: "English headline",
          message: "Enter a headline.",
          section: "content"
        })
      ]
    });
  });

  it("turns target conflicts and network failures into safe retry guidance", () => {
    expect(
      readPopupEditorFailure(
        new ApiClientError("Conflict", 409, { code: "POPUP_TARGET_CONFLICT", conflicts: [] }),
        "activate"
      )
    ).toMatchObject({
      title: "Popup was not activated",
      message: "Another active popup already targets this Page scope.",
      issues: [expect.objectContaining({ fieldId: "popup-target-pages", section: "global" })]
    });

    expect(readPopupEditorFailure(new TypeError("Failed to fetch"), "save")).toEqual({
      title: "Popup was not saved",
      message: "We couldn’t reach the server. Check your connection and try again.",
      issues: []
    });
  });

  it("explains optimistic conflicts and local CTA destination failures", () => {
    expect(
      readPopupEditorFailure(
        new ApiClientError("Conflict", 409, { code: "VERSION_CONFLICT" }),
        "save"
      )
    ).toEqual({
      title: "Popup was not saved",
      message: "The popup changed on the server. Refresh it and try again.",
      issues: []
    });

    expect(
      readPopupEditorFailure(
        new Error(
          "Multiple destinations are stored: choose one destination before saving this CTA."
        ),
        "create"
      )
    ).toEqual({
      title: "Popup was not created",
      message: "Review the primary action destination and try again.",
      issues: [
        expect.objectContaining({
          fieldId: "popup-cta-destination",
          section: "action"
        })
      ]
    });
  });

  it("conforms Popup failures to the shared editor issue contract", () => {
    const failure = readPopupEditorFailure(
      new ApiClientError("Invalid popup", 400, {
        issues: [{ code: "REQUIRED", path: "contentAr.headline" }]
      }),
      "save"
    );

    expect(failure.issues[0]).toMatchObject({
      code: "REQUIRED",
      fieldId: "popup-headline",
      fieldPath: "contentAr.headline",
      language: "ar",
      panel: "content"
    });
  });
});
