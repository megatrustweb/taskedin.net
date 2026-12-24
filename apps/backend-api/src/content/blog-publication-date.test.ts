import "reflect-metadata";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorialSaveDto } from "../cms/editorial/editorial.dto.js";
import { CreateBlogPageDto, UpdateBlogPageTaxonomyDto } from "../cms/pages/dto/pages.dto.js";
import { CreatePrivatePreviewDto } from "../cms/private-preview/private-preview.dto.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { BlogPostDto } from "./dto/content.dto.js";

const metadata = { titleAr: "مقال", titleEn: "Post", slugAr: "مقال", slugEn: "post" };
const blog = { expectedVersion: 1 };
const workingCopy = { ownerVersion: 1, draftVersion: 0, intent: "draft" };
const publishedAt = "2022-02-28T12:45:10.001+02:00";
const preview = { ...metadata, ...blog, language: "en", drafts: [] };
const parse = (type: new () => object, body: unknown) =>
  strictValidationPipe(type).transform(body, { type: "body" });

describe("manual blog publication date", () => {
  afterEach(() => vi.useRealTimers());

  it("allows omission or an explicit past instant across the Blog editor", async () => {
    for (const date of [undefined, publishedAt, "2024-02-29T12:45:10Z"]) {
      const settings = date === undefined ? {} : { publishedAt: date };
      await expect(parse(BlogPostDto, { ...metadata, ...settings })).resolves.toMatchObject(
        settings
      );
      await expect(parse(CreateBlogPageDto, { ...metadata, ...settings })).resolves.toMatchObject(
        settings
      );
      await expect(
        parse(UpdateBlogPageTaxonomyDto, { ...blog, ...settings })
      ).resolves.toMatchObject(settings);
      await expect(
        parse(EditorialSaveDto, { ...workingCopy, blog: settings })
      ).resolves.toMatchObject({ blog: settings });
      await expect(
        parse(CreatePrivatePreviewDto, { ...preview, blog: { ...blog, ...settings } })
      ).resolves.toMatchObject({ blog: settings });
    }
  });

  it.each([
    null,
    1234,
    "",
    "2023-02-29T10:00:00Z",
    "2024-02-30T10:00:00Z",
    "2024-01-01",
    "2024-01-01T15:00:00",
    "2024-01-01T15:00:00+25:00",
    "2025-01-01T14:00:00+02:00",
    "2025-01-01T11:59:00-01:00"
  ])("rejects invalid, simultaneous or future timestamps (%s)", async (date) => {
    vi.useFakeTimers({ now: new Date("2025-01-01T12:00:00Z") });
    const settings = { publishedAt: date };
    const error = (path: string) => ({
      status: 400,
      response: { code: "VALIDATION_FAILED", issues: [{ path, code: "PAST_TIMESTAMP_REQUIRED" }] }
    });
    await expect(parse(BlogPostDto, { ...metadata, ...settings })).rejects.toMatchObject(
      error("publishedAt")
    );
    await expect(parse(CreateBlogPageDto, { ...metadata, ...settings })).rejects.toMatchObject(
      error("publishedAt")
    );
    await expect(parse(UpdateBlogPageTaxonomyDto, { ...blog, ...settings })).rejects.toMatchObject(
      error("publishedAt")
    );
    await expect(
      parse(EditorialSaveDto, { ...workingCopy, intent: "publish", blog: settings })
    ).rejects.toMatchObject(error("blog.publishedAt"));
    await expect(
      parse(CreatePrivatePreviewDto, { ...preview, blog: { ...blog, ...settings } })
    ).rejects.toMatchObject(error("blog.publishedAt"));
  });
});
