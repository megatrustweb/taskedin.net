import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { SectionWriteValidationService } from "./section-write-validation.service.js";

function validate(
  preset: "blogsFeatured" | "blogsIndex",
  settings: Record<string, unknown>,
  contentEn: Record<string, unknown> = {},
  contentAr: Record<string, unknown> = {}
) {
  const prisma = {
    widgetDefinition: { findUnique: vi.fn().mockResolvedValue({ key: "blog_listing" }) }
  };
  const service = new SectionWriteValidationService(
    prisma as unknown as ConstructorParameters<typeof SectionWriteValidationService>[0]
  );
  return service.validate({
    rendererDefinitionId: "listing",
    config: { ...settings, presentation: { widgetKey: "blog_listing", preset } },
    contentAr,
    contentEn
  });
}

describe("Blog listing writes", () => {
  it("accepts independent bilingual rail labels and numeric limits including zero", async () => {
    const contentEn = { featuredLabel: "Chosen for you", readMoreLabel: "Read" };
    const contentAr = { featuredLabel: "اختياراتنا", readMoreLabel: "اقرأ" };
    for (const featuredLimit of [0, 6]) {
      await expect(
        validate("blogsFeatured", { featuredLimit }, contentEn, contentAr)
      ).resolves.toMatchObject({ config: { featuredLimit }, contentEn, contentAr });
    }
  });

  it("never recreates a rail when saving an independent grid", async () => {
    const grid = await validate("blogsIndex", { pageSize: "24", searchEnabled: false });
    expect(grid.config).toMatchObject({ pageSize: 24, searchEnabled: false });
    expect(grid.config).not.toHaveProperty("featuredLimit");
    expect(grid.contentAr).not.toHaveProperty("featuredLabel");
    expect(grid.contentEn).not.toHaveProperty("featuredLabel");
  });

  it("retains unmodified rail fields on historical combined grid snapshots", async () => {
    await expect(
      validate("blogsIndex", { featuredLimit: "4" }, { featuredLabel: "Spotlight" })
    ).resolves.toMatchObject({
      config: { featuredLimit: 4 },
      contentEn: { featuredLabel: "Spotlight" }
    });
  });

  it.each([-1, 7, 1.5, "3px", null, true, ""])(
    "rejects invalid featured limits (%s)",
    async (featuredLimit) => {
      await expect(validate("blogsFeatured", { featuredLimit })).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
  );

  it("rejects mixed controls, unexpected labels and invalid page sizes", async () => {
    await expect(validate("blogsFeatured", { pageSize: 6 })).rejects.toBeInstanceOf(
      BadRequestException
    );
    await expect(
      validate("blogsFeatured", {}, { searchPlaceholder: "Find" })
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(validate("blogsIndex", {}, {}, { html: "unexpected" })).rejects.toBeInstanceOf(
      BadRequestException
    );
    for (const pageSize of [0, 25, " "]) {
      await expect(validate("blogsIndex", { pageSize })).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
  });
});
