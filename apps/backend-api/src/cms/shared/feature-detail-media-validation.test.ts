import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { SectionWriteValidationService } from "./section-write-validation.service.js";

describe("Feature Detail gallery validation", () => {
  it("accepts gallery videos including localized alternatives, without widening other media slots", async () => {
    const media = (id: string, mimeType: string) => ({
      id,
      mimeType,
      publicUrl: "/uploads/sample.mp4",
      altTextEn: "Clip",
      altTextAr: "عرض"
    });
    const prisma = {
      widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "media_gallery" }) },
      mediaFile: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            media("video", "video/mp4"),
            media("alternative", "video/webm"),
            media("pdf", "application/pdf")
          ])
      }
    };
    const service = new SectionWriteValidationService(
      prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
    );
    const fixture = (id: string, field = "mediaItems") => {
      const content = {
        title: "Gallery",
        eyebrow: "Showcase",
        description: "",
        mediaItems: [1, 2, 3].map((index) => ({
          id: "item-" + index,
          title: "Step",
          description: "",
          mediaId: id
        }))
      };
      return {
        rendererDefinitionId: "gallery",
        config: {
          presentation: { widgetKey: "media_gallery", preset: "featureDetailMedia" },
          localizedImages: [{ path: [field, "item-1", "mediaId"], mediaIdAr: "alternative" }]
        },
        contentAr: content,
        contentEn: content
      };
    };
    await expect(service.validate(fixture("video"))).resolves.toMatchObject({
      contentEn: fixture("video").contentEn
    });
    await expect(service.validate(fixture("pdf"))).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.validate(fixture("video", "testimonials"))).rejects.toBeInstanceOf(
      BadRequestException
    );
  });
});
