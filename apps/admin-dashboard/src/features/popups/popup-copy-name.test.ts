import { describe, expect, it } from "vitest";

import { popupCopyNames } from "./popup-copy-name";

describe("popupCopyNames", () => {
  it("adds bilingual copy labels without exceeding the API name limit", () => {
    expect(popupCopyNames({ nameAr: "حملة", nameEn: "Campaign" })).toEqual({
      nameAr: "نسخة من حملة",
      nameEn: "Campaign Copy"
    });

    const names = popupCopyNames({ nameAr: "ع".repeat(160), nameEn: "x".repeat(160) });
    expect(names.nameAr).toHaveLength(160);
    expect(names.nameAr.startsWith("نسخة من ")).toBe(true);
    expect(names.nameEn).toHaveLength(160);
    expect(names.nameEn.endsWith(" Copy")).toBe(true);
  });
});
