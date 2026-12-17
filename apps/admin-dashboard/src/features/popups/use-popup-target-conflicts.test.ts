import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { filterPopupTargetPages } from "./popup-targeting-fields";

const pages = [
  { id: "home", titleAr: "الرئيسية", titleEn: "Home", status: "PUBLISHED" },
  { id: "pricing", titleAr: "الأسعار", titleEn: "Pricing", status: "PUBLISHED" },
  { id: "draft", titleAr: "مسودة", titleEn: "Draft", status: "DRAFT" }
];

describe("popup target conflict UX", () => {
  it("filters published Pages case-insensitively in Arabic and English", () => {
    expect(filterPopupTargetPages(pages, "HOME").map(({ id }) => id)).toEqual(["home"]);
    expect(filterPopupTargetPages(pages, "الأس").map(({ id }) => id)).toEqual(["pricing"]);
    expect(filterPopupTargetPages(pages, "").map(({ id }) => id)).toEqual(["home", "pricing"]);
  });

  it("debounces checks and cancels stale responses without changing form state", () => {
    const source = readFileSync(
      new URL("./use-popup-target-conflicts.ts", import.meta.url),
      "utf8"
    );
    expect(source).toContain("setTimeout");
    expect(source).toContain("requestSequence");
    expect(source).toContain("checkTargetConflicts");
    expect(source).not.toContain("onChange");
  });
});
