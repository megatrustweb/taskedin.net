import type { ValidationError } from "class-validator";
import { describe, expect, it } from "vitest";

import { flattenValidationErrors, safeValidationException } from "./safe-validation-error.js";

describe("flattenValidationErrors", () => {
  it("keeps nested and repeated field paths while removing duplicate issues", () => {
    const errors: ValidationError[] = [
      {
        property: "titleAr",
        value: "x",
        target: { titleAr: "private draft" },
        constraints: {
          minLength: "titleAr is too short",
          customConstraint: "custom failure"
        }
      },
      {
        property: "titleAr",
        constraints: { minLength: "duplicate too-short failure" }
      },
      {
        property: "seo",
        children: [
          {
            property: "metaTitleEn",
            constraints: { maxLength: "meta title is too long" }
          }
        ]
      },
      {
        property: "items",
        children: [
          {
            property: "0",
            children: [
              {
                property: "label",
                constraints: { isNotEmpty: "label is required" }
              }
            ]
          }
        ]
      }
    ];

    expect(flattenValidationErrors(errors)).toEqual([
      { code: "TOO_SHORT", path: "titleAr" },
      { code: "INVALID", path: "titleAr" },
      { code: "TOO_LONG", path: "seo.metaTitleEn" },
      { code: "REQUIRED", path: "items.0.label" }
    ]);
  });

  it.each([
    ["isDefined", "REQUIRED"],
    ["isNotEmpty", "REQUIRED"],
    ["minLength", "TOO_SHORT"],
    ["maxLength", "TOO_LONG"],
    ["arrayMaxSize", "TOO_LONG"],
    ["isString", "INVALID_TYPE"],
    ["isBoolean", "INVALID_TYPE"],
    ["isInt", "INVALID_TYPE"],
    ["isObject", "INVALID_TYPE"],
    ["isArray", "INVALID_TYPE"],
    ["isIn", "INVALID_CHOICE"],
    ["isUuid", "INVALID_ID"],
    ["isUrl", "INVALID_URL"],
    ["customConstraint", "INVALID"]
  ])("maps %s to %s", (constraint, code) => {
    expect(
      flattenValidationErrors([
        { property: "field", constraints: { [constraint]: "unsafe validator message" } }
      ])
    ).toEqual([{ code, path: "field" }]);
  });

  it("never serializes rejected values, targets, or validator prose", () => {
    const issues = flattenValidationErrors([
      {
        property: "secretField",
        value: "submitted secret",
        target: { secretField: "private target" },
        constraints: { isString: "unsafe validator prose" }
      }
    ]);

    expect(JSON.stringify(issues)).toBe('[{"code":"INVALID_TYPE","path":"secretField"}]');
  });
});

describe("safeValidationException", () => {
  it("creates the stable compatible validation response", () => {
    const exception = safeValidationException([
      { property: "titleEn", constraints: { isNotEmpty: "unsafe prose" } }
    ]);

    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      code: "VALIDATION_FAILED",
      message: "Review the highlighted fields.",
      issues: [{ code: "REQUIRED", path: "titleEn" }]
    });
  });
});
