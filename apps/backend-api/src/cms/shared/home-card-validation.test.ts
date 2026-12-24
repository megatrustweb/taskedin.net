import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { normalizeSectionConfig } from "./section-config-validation.js";
import { SectionWriteValidationService } from "./section-write-validation.service.js";

describe("Home card display settings", () => {
  it.each([
    [
      "feature_listing",
      "useCasesSlider",
      ["showCounter", "showCardNumber", "showCardButton", "showCardDescription"]
    ],
    [
      "cards_grid",
      "testimonialCarousel",
      ["showRating", "showRole", "showAvatar", "showName", "showQuoteTitle", "showQuoteDescription"]
    ],
    [
      "cta_banner",
      "default",
      ["showListIcons", "showNote", "showPrimaryButton", "showSecondaryButton"]
    ]
  ] as const)(
    "accepts legacy settings and only boolean visibility values for %s",
    (widgetKey, preset, fields) => {
      const presentation = { widgetKey, preset };
      const normalize = (settings: Record<string, unknown>) =>
        normalizeSectionConfig(widgetKey, { presentation, ...settings });
      expect(normalize({})).toMatchObject({ presentation });
      for (const key of fields) {
        expect(normalize({ [key]: false })).toMatchObject({ [key]: false });
        expect(() => normalize({ [key]: "false" })).toThrow(BadRequestException);
      }
      if (preset !== "default") {
        expect(normalize({ pauseOnHover: true, pauseOnHold: false })).toMatchObject({
          pauseOnHover: true,
          pauseOnHold: false
        });
        expect(() => normalize({ pauseOnHover: "false" })).toThrow(BadRequestException);
        expect(() => normalize({ pauseOnHold: 1 })).toThrow(BadRequestException);
        expect(() => normalize({ autoplayIntervalMs: 2_999 })).toThrow(BadRequestException);
        expect(normalize({ autoplayIntervalMs: 3_000 })).toMatchObject({
          autoplayIntervalMs: 3_000
        });
      }
    }
  );

  it("keeps List Banner icons on the approved options, including older settings with no presentation", () => {
    expect(normalizeSectionConfig("cta_banner", { listIcon: "arrow" })).toMatchObject({
      listIcon: "arrow"
    });
    expect(() => normalizeSectionConfig("cta_banner", { listIcon: "custom" })).toThrow(
      BadRequestException
    );
  });

  it("keeps localized scores and rejects divergent or unavailable portraits", async () => {
    const prisma = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "cards_grid" }) },
      mediaFile: { findMany: vi.fn().mockResolvedValue([]) }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const input = (rating: string, arPhoto = "", enPhoto = "") => ({
      rendererDefinitionId: "renderer",
      config: { presentation: { widgetKey: "cards_grid", preset: "testimonialCarousel" } },
      contentAr: { testimonials: [{ id: "one", rating, mediaId: arPhoto }] },
      contentEn: { testimonials: [{ id: "one", rating: "4.9", mediaId: enPhoto }] }
    });
    for (const score of ["", "٠", "٤٫٨", "4,8", "5.0"]) {
      const data = input(score);
      await expect(service.validate(data)).resolves.toMatchObject({
        contentAr: data.contentAr,
        contentEn: data.contentEn
      });
    }
    for (const score of ["5.1", "٥٫٢", "-1", "1e-2", "four"]) {
      await expect(service.validate(input(score))).rejects.toThrow(BadRequestException);
    }
    await expect(service.validate(input("", "one", "two"))).rejects.toThrow(BadRequestException);
    expect(prisma.mediaFile.findMany).not.toHaveBeenCalled();
    await expect(service.validate(input("", "one", "one"))).rejects.toThrow(BadRequestException);
    expect(prisma.mediaFile.findMany).toHaveBeenCalledOnce();
  });
});
