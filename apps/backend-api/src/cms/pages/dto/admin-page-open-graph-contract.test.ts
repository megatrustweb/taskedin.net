import "reflect-metadata";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";

import { PagesService } from "../pages.service.js";
import { CreatePageDto, UpdatePageDto } from "./pages.dto.js";

const imageId = "33333333-3333-4333-8333-333333333333";
const pageId = "11111111-1111-4111-8111-111111111111";
const form = {
  titleAr: "صفحة",
  titleEn: "Page",
  slugAr: "صفحة",
  slugEn: "page",
  templateId: "22222222-2222-4222-8222-222222222222",
  seo: {
    metaTitleAr: "",
    metaTitleEn: "",
    metaDescriptionAr: "",
    metaDescriptionEn: "",
    focusKeyphraseAr: "",
    focusKeyphraseEn: ""
  },
  openGraph: {
    titleAr: "عنوان المشاركة",
    titleEn: "Share title",
    descriptionAr: "",
    descriptionEn: "",
    imageMediaId: ""
  },
  canonicalUrlAr: "",
  canonicalUrlEn: "",
  indexable: true
};

// Load the browser's pure request adapter while retaining each package's compiler settings.
const { pageCreatePayload, pageMetadataPayload } = await import(
  new URL(
    "../../../../../admin-dashboard/src/features/page-builder/pages/page-editor-adapter.ts",
    import.meta.url
  ).href
);

describe("Admin Open Graph request contract", () => {
  for (const imageMediaId of ["", imageId]) {
    it(`accepts a new Page ${imageMediaId ? "with" : "without"} an image`, async () => {
      const payload = pageCreatePayload({
        ...form,
        status: "DRAFT",
        openGraph: { ...form.openGraph, imageMediaId }
      });
      await expect(
        validate(plainToInstance(CreatePageDto, payload), {
          forbidNonWhitelisted: true,
          whitelist: true
        })
      ).resolves.toEqual([]);
      expect(payload).not.toHaveProperty("status");
      if (imageMediaId) expect(payload.openGraph.imageMediaId).toBe(imageMediaId);
      else expect(payload.openGraph).not.toHaveProperty("imageMediaId");
    });
  }

  it("accepts metadata with no optional image through the strict API DTO", async () => {
    const payload = pageMetadataPayload(form, 1);
    await expect(validate(plainToInstance(UpdatePageDto, payload))).resolves.toEqual([]);
    expect(payload.openGraph).not.toHaveProperty("imageMediaId");
  });

  it("preserves an existing valid image when metadata is saved unchanged", async () => {
    const payload = pageMetadataPayload(
      { ...form, openGraph: { ...form.openGraph, imageMediaId: imageId } },
      1
    );
    await expect(validate(plainToInstance(UpdatePageDto, payload))).resolves.toEqual([]);
    expect(payload.openGraph.imageMediaId).toBe(imageId);
  });

  it("clears a previous image through Open Graph object replacement", async () => {
    let stored = { id: pageId, ogJson: { imageMediaId: imageId, titleEn: "Previous title" } };
    const page = {
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn(async () => stored),
      findUniqueOrThrow: vi.fn(async () => stored),
      updateMany: vi.fn(async ({ data }: { data: { ogJson: typeof stored.ogJson } }) => {
        stored = { ...stored, ogJson: data.ogJson };
        return { count: 1 };
      })
    };
    const prisma = {
      page,
      $transaction: async (run: (tx: { page: typeof page }) => Promise<unknown>) => run({ page })
    };
    type Dependencies = ConstructorParameters<typeof PagesService>;
    const service = new PagesService(
      prisma as unknown as Dependencies[0],
      {} as Dependencies[1],
      {} as Dependencies[2],
      {} as Dependencies[3],
      { write: vi.fn().mockResolvedValue({}) } as unknown as Dependencies[4],
      { invalidate: vi.fn() } as unknown as Dependencies[5]
    );
    const dto = plainToInstance(UpdatePageDto, pageMetadataPayload(form, 1));
    await expect(validate(dto)).resolves.toEqual([]);
    await service.update(pageId, dto);
    expect(stored.ogJson).toEqual({ titleAr: "عنوان المشاركة", titleEn: "Share title" });
    expect(stored.ogJson).not.toHaveProperty("imageMediaId");
  });

  it("retains strict rejection of a nonempty invalid media identifier", async () => {
    const payload = pageMetadataPayload(
      { ...form, openGraph: { ...form.openGraph, imageMediaId: "invalid-media-id" } },
      1
    );
    const issues = await validate(plainToInstance(UpdatePageDto, payload));
    expect(issues).toEqual([
      expect.objectContaining({
        property: "openGraph",
        children: [expect.objectContaining({ property: "imageMediaId" })]
      })
    ]);
  });
});
