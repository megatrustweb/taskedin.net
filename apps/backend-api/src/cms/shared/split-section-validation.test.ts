import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../database/prisma.service.js";
import { collectPublicMediaIds } from "../../public/public-media.js";
import { PreviewMediaService } from "./preview-media.service.js";
import { normalizeSectionConfig } from "./section-config-validation.js";
import { normalizeSectionContent } from "./section-content-validation.js";
import { SectionWriteValidationService } from "./section-write-validation.service.js";

const orbit = { widgetKey: "logo_grid", preset: "integrationsOrbit" };
const checklist = { widgetKey: "benefits", preset: "mediaSplit" };
const numbered = { widgetKey: "benefits", preset: "editorialFeature" };
const hubMediaId = "11111111-1111-4111-8111-111111111111";
const image = { id: hubMediaId, publicUrl: "/uploads/logo.webp", mimeType: "image/webp" };
const input = {
  rendererDefinitionId: "logo-grid-id",
  contentAr: { hubText: "مهام <highlight>فريقي</highlight>" },
  contentEn: { hubText: "My <highlight>team</highlight>" },
  config: { presentation: orbit, hubMediaId }
};

function fixture(media: (typeof image)[]) {
  const prisma = {
    widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "logo_grid" }) },
    mediaFile: { findMany: vi.fn().mockResolvedValue(media) }
  } as unknown as PrismaService;
  return {
    service: new SectionWriteValidationService(prisma),
    preview: new PreviewMediaService(prisma)
  };
}

describe("split section write contracts", () => {
  it.each([checklist, numbered, orbit])("validates layout toggles for $preset", (value) => {
    const presentation = { ...value, swapSides: true, showHeadingUnderline: false };
    expect(normalizeSectionConfig(value.widgetKey, { presentation })).toMatchObject({
      presentation
    });
    for (const key of ["swapSides", "showHeadingUnderline"]) {
      expect(() =>
        normalizeSectionConfig(value.widgetKey, {
          presentation: { ...presentation, [key]: "false" }
        })
      ).toThrow(BadRequestException);
    }
  });

  it("preserves older rows and checks shared checklist icon identity in both languages", () => {
    const content = (title: string, iconKey?: string) => ({
      benefits: [{ id: "row", title, ...(iconKey && { iconKey }) }]
    });
    const ar = content("عنوان", "award");
    const en = content("Title", "award");
    const save = (enRow: ReturnType<typeof content>) =>
      normalizeSectionContent("benefits", ar, enRow, { presentation: checklist });
    expect(save(en)).toEqual({ contentAr: ar, contentEn: en });
    expect(() => save(content("Title", "rocket"))).toThrow(BadRequestException);
    const bad = content("Title", "constructor");
    expect(() =>
      normalizeSectionContent("benefits", bad, bad, {
        presentation: checklist
      })
    ).toThrow(BadRequestException);
    const previous = content("Retained");
    expect(
      normalizeSectionContent("benefits", previous, previous, {
        presentation: numbered
      })
    ).toEqual({ contentAr: previous, contentEn: previous });
  });

  it("projects a real image into public and preview media, preserving independent hub names", async () => {
    const { service, preview } = fixture([image]);
    const saved = await service.validate(input);
    expect(saved).toMatchObject({
      contentAr: input.contentAr,
      contentEn: input.contentEn,
      config: input.config
    });
    expect(collectPublicMediaIds(saved)).toEqual([hubMediaId]);
    await expect(preview.forSection(saved)).resolves.toMatchObject([{ id: hubMediaId }]);
  });

  it("rejects missing, deleted or non-image hub selections, while retaining the fallback", async () => {
    for (const rows of [[], [{ ...image, mimeType: "application/pdf" }]]) {
      const { service } = fixture(rows);
      await expect(service.validate(input)).rejects.toMatchObject({
        response: { issues: [{ code: "INVALID_ID", path: "config.hubMediaId" }] }
      });
      await expect(
        service.validate({ ...input, config: { presentation: orbit } })
      ).resolves.toMatchObject({
        config: { presentation: orbit }
      });
    }
    expect(() =>
      normalizeSectionConfig("logo_grid", {
        presentation: orbit,
        hubMediaId: "https://example.test/logo.png"
      })
    ).toThrow(BadRequestException);
  });

  it.each(["<script>bad</script>", "<highlight>unclosed", "x".repeat(121)])(
    "rejects malformed or oversized hub names",
    (hubText) => {
      expect(() =>
        normalizeSectionContent("logo_grid", input.contentAr, { hubText }, input.config)
      ).toThrow(BadRequestException);
    }
  );
});
