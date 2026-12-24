import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";

import {
  ApplyPageTemplateDto,
  CreatePageDto,
  UpdatePageDto,
  CreateBlogPageDto,
  CreateFeaturePageDto
} from "./pages.dto.js";
import { PagesController } from "../pages.controller.js";

const templateId = "11111111-1111-4111-8111-111111111111";

describe("Pages DTO validation", () => {
  const metadata = { titleAr: "العنوان", titleEn: "Title", slugAr: "عنوان", slugEn: "title" };
  const strict = { whitelist: true, forbidNonWhitelisted: true };
  it("admits listing fields on create and still rejects unsupported writes and invalid metadata", async () => {
    const post = {
      ...metadata,
      categoryId: templateId,
      tagIds: [templateId],
      authorNameAr: "الكاتب",
      excerptEn: "Post",
      coverMediaId: templateId,
      readingTimeMinutesEn: 4,
      isFeatured: true,
      featuredOrder: 2
    };
    expect(await validate(plainToInstance(CreateBlogPageDto, post), strict)).toEqual([]);
    const invalid = plainToInstance(CreateBlogPageDto, {
      ...post,
      authorNameAr: "x".repeat(161),
      tagIds: [templateId, templateId],
      readingTimeMinutesEn: 0,
      coverMediaId: "ftp://image",
      expectedVersion: 1,
      titleEn: " ",
      status: "PUBLISHED"
    });
    expect((await validate(invalid, strict)).map(({ property }) => property)).toEqual(
      expect.arrayContaining([
        "authorNameAr",
        "tagIds",
        "readingTimeMinutesEn",
        "coverMediaId",
        "expectedVersion",
        "titleEn",
        "status"
      ])
    );
  });
  it("accepts gallery keys, rejecting unknown icons", async () => {
    const dto = (iconKey: string) =>
      plainToInstance(CreateFeaturePageDto, {
        ...metadata,
        templateId,
        categoryId: templateId,
        details: { summaryEn: "EN", summaryAr: "عربي", showOnIndex: true, iconKey }
      });
    expect(await validate(dto("kanban"), strict)).toEqual([]);
    expect(await validate(dto("<svg>"), strict)).toHaveLength(1);
  });
  it("requires a template only when a page is created", async () => {
    const create = plainToInstance(CreatePageDto, {
      titleAr: "الرئيسية",
      titleEn: "Home",
      slugAr: "الرئيسية",
      slugEn: "home",
      templateId
    });
    const update = plainToInstance(UpdatePageDto, {
      titleAr: "الرئيسية",
      titleEn: "Home",
      slugAr: "الرئيسية",
      slugEn: "home",
      expectedVersion: 2
    });

    await expect(validate(create)).resolves.toHaveLength(0);
    await expect(validate(update)).resolves.toHaveLength(0);
    expect(update).not.toHaveProperty("templateId");
  });

  it("requires apply mode, template UUID, and a positive owner version", async () => {
    const dto = plainToInstance(ApplyPageTemplateDto, {
      templateId: "bad",
      mode: "MERGE",
      expectedOwnerVersion: 0
    });

    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["templateId", "mode", "expectedOwnerVersion"])
    );
  });
});

describe("PagesController route surface", () => {
  it("owns metadata and canonical section handlers without legacy overlap", () => {
    expect(Reflect.getMetadata(PATH_METADATA, PagesController)).toBe("cms/pages");
    expect(
      Object.getOwnPropertyNames(PagesController.prototype).filter((name) => name !== "constructor")
    ).toEqual([
      "list",
      "options",
      "slugAvailability",
      "get",
      "create",
      "createFeature",
      "createBlog",
      "blogSettings",
      "editBlogTaxonomy",
      "bulkStatus",
      "update",
      "publish",
      "unpublish",
      "previewData",
      "applyTemplate",
      "addSection",
      "restoreSectionHistory",
      "reorderSections",
      "updateSection",
      "duplicateSection",
      "setSectionVisibility",
      "removeSection"
    ]);
  });
});
import "reflect-metadata";

import { PATH_METADATA } from "@nestjs/common/constants.js";
