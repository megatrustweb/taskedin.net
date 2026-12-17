import { z } from "zod";
import { describe, expect, it } from "vitest";

import { safeSectionValidationException, zodSectionIssues } from "./section-validation-error.js";

function issuesFor(schema: z.ZodType, value: unknown) {
  const parsed = schema.safeParse(value);
  if (parsed.success) throw new Error("Expected the fixture to fail validation.");
  return parsed.error.issues;
}

describe("zodSectionIssues", () => {
  it("prefixes an Arabic field path without exposing validator prose", () => {
    const issues = zodSectionIssues(
      "contentAr",
      issuesFor(z.object({ title: z.string().min(3) }), { title: "x" })
    );

    expect(issues).toEqual([{ code: "TOO_SHORT", path: "contentAr.title" }]);
    expect(JSON.stringify(issues)).not.toContain("Too small");
  });

  it("keeps repeated English and presentation config paths", () => {
    const contentIssues = zodSectionIssues(
      "contentEn",
      issuesFor(z.object({ cards: z.array(z.object({ title: z.string().min(1) })) }), {
        cards: [{ title: "" }]
      })
    );
    const configIssues = zodSectionIssues(
      "config",
      issuesFor(z.object({ presentation: z.object({ preset: z.literal("approved") }) }), {
        presentation: { preset: "retired" }
      })
    );

    expect(contentIssues).toEqual([{ code: "TOO_SHORT", path: "contentEn.cards.0.title" }]);
    expect(configIssues).toEqual([{ code: "INVALID_CHOICE", path: "config.presentation.preset" }]);
  });

  it("bounds issue counts and sanitized paths", () => {
    const schema = z.object(
      Object.fromEntries(
        Array.from({ length: 60 }, (_, index) => [`unsafe field ${index}`, z.string().min(1)])
      )
    );
    const value = Object.fromEntries(
      Array.from({ length: 60 }, (_, index) => [`unsafe field ${index}`, ""])
    );

    const issues = zodSectionIssues("config", issuesFor(schema, value));

    expect(issues).toHaveLength(50);
    expect(issues.every((issue) => issue.path.length <= 240)).toBe(true);
    expect(issues.every((issue) => !issue.path.includes(" "))).toBe(true);
  });
});

describe("safeSectionValidationException", () => {
  it("returns a stable safe Section validation body", () => {
    const exception = safeSectionValidationException("SECTION_CONTENT_VALIDATION_FAILED", [
      {
        code: "LOCALIZED_STRUCTURE_MISMATCH",
        path: "contentAr.cards",
        sectionId: "section-1"
      }
    ]);

    expect(exception.getResponse()).toEqual({
      code: "SECTION_CONTENT_VALIDATION_FAILED",
      message: "Review the highlighted section fields.",
      issues: [
        {
          code: "LOCALIZED_STRUCTURE_MISMATCH",
          path: "contentAr.cards",
          sectionId: "section-1"
        }
      ]
    });
  });
});
