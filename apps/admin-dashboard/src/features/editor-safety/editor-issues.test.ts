import { describe, expect, it } from "vitest";

import { ApiClientError } from "../../lib/api-client";
import { readAdminApiIssues } from "./editor-issues";

describe("readAdminApiIssues", () => {
  it("reads safe DTO and Section issues with optional Section IDs", () => {
    const error = new ApiClientError("unsafe backend prose", 400, {
      code: "VALIDATION_FAILED",
      message: "arbitrary private message",
      issues: [
        { code: "REQUIRED", path: "titleAr" },
        {
          code: "TOO_LONG",
          path: "contentEn.cards.0.title",
          sectionId: "section-1"
        }
      ]
    });

    expect(readAdminApiIssues(error)).toEqual([
      { code: "REQUIRED", path: "titleAr" },
      {
        code: "TOO_LONG",
        path: "contentEn.cards.0.title",
        sectionId: "section-1"
      }
    ]);
  });

  it("rejects malformed and overlong issue fields", () => {
    const error = new ApiClientError("failed", 400, {
      issues: [
        null,
        "bad",
        { code: "required", path: "titleAr" },
        { code: "REQUIRED", path: "unsafe path" },
        { code: "X".repeat(65), path: "titleEn" },
        { code: "REQUIRED", path: "x".repeat(241) },
        { code: "REQUIRED", path: "titleEn", sectionId: "x".repeat(101) }
      ]
    });

    expect(readAdminApiIssues(error)).toEqual([]);
  });

  it("caps the parsed issue count", () => {
    const error = new ApiClientError("failed", 400, {
      issues: Array.from({ length: 60 }, (_, index) => ({
        code: "INVALID",
        path: `items.${index}.title`
      }))
    });

    expect(readAdminApiIssues(error)).toHaveLength(50);
  });

  it("supports safe domain field maps without rendering their values", () => {
    const error = new ApiClientError("failed", 409, {
      code: "PAGE_SLUG_EXISTS",
      fields: {
        slugAr: "This Arabic slug is already in use.",
        slugEn: true,
        ignored: false
      },
      message: "database detail that must not become a field message"
    });

    const issues = readAdminApiIssues(error);

    expect(issues).toEqual([
      { code: "PAGE_SLUG_EXISTS", path: "slugAr" },
      { code: "PAGE_SLUG_EXISTS", path: "slugEn" }
    ]);
    expect(JSON.stringify(issues)).not.toContain("database detail");
    expect(JSON.stringify(issues)).not.toContain("already in use");
  });

  it("returns no issues for arbitrary errors or malformed bodies", () => {
    expect(readAdminApiIssues(new Error("private failure"))).toEqual([]);
    expect(readAdminApiIssues(new ApiClientError("failed", 400, { issues: {} }))).toEqual([]);
  });
});
