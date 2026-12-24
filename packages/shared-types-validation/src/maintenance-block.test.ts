import { describe, expect, it } from "vitest";
import { defaultMaintenanceBlock, maintenanceBlockSchema } from "./maintenance-block.ts";

describe("Maintenance block settings", () => {
  it("retains authored lines and optional hidden controls", () => {
    const input = {
      ...defaultMaintenanceBlock,
      titleAr: "سنعود\nقريبًا",
      showRetry: false,
      retryLabelAr: ""
    };
    expect(maintenanceBlockSchema.parse(input)).toEqual(input);
    expect(maintenanceBlockSchema.parse(defaultMaintenanceBlock)).toEqual(defaultMaintenanceBlock);
  });

  it.each([
    { version: 2 },
    { titleAr: " " },
    { retryLabelEn: "" },
    { titleEn: "a".repeat(161) },
    { descriptionAr: "a".repeat(801) },
    { descriptionEn: "<b>html</b>" },
    { style: {} },
    { showRetry: "true" },
    { showCountdown: true },
    { returnAt: "2027-02-29T12:00:00.000Z" },
    { returnAt: "2027-01-05T12:00" }
  ])("rejects an invalid change %o", (patch) => {
    expect(maintenanceBlockSchema.safeParse({ ...defaultMaintenanceBlock, ...patch }).success).toBe(
      false
    );
  });
});
