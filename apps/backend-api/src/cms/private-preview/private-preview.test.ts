import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException
} from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PrivatePreviewOriginGuard } from "./private-preview-origin.guard.js";
import { PrivatePreviewController } from "./private-preview.controller.js";
import { CreatePrivatePreviewDto } from "./private-preview.dto.js";
import {
  authorizePrivatePreview,
  indexPreviewDrafts,
  PrivatePreviewService
} from "./private-preview.service.js";
import { PrivatePreviewStore, previewSeconds } from "./private-preview.store.js";

const id = "22222222-2222-4222-8222-222222222222";
const permissions = ["pages.read", "pages.write", "page_builder.write"];
const input: CreatePrivatePreviewDto = {
  titleAr: "مسودة",
  titleEn: "Draft",
  slugAr: "منتج",
  slugEn: "feature",
  expectedVersion: 3,
  language: "en",
  seo: { metaTitleEn: "Preview draft" },
  drafts: [{ id, version: 1, visible: false }]
};

describe("private page snapshots", () => {
  it("projects the manual date only into the private article and page snapshot", async () => {
    const current = new Date("2021-01-12T10:00:00Z");
    const source = {
      id,
      version: 3,
      purpose: "BLOG_POST",
      publishedAt: current,
      widgets: [],
      blogPost: { publishedAt: current }
    };
    const issue = vi.fn();
    const service = new PrivatePreviewService(
      { page: { findUnique: vi.fn().mockResolvedValue(source) } } as never,
      {} as never,
      { forSections: vi.fn().mockResolvedValue(new Map()) } as never,
      { issue } as never
    );
    const blog = { expectedVersion: 3, publishedAt: "2020-11-24T18:45:00+02:00" };
    await service.create(id, { ...input, drafts: [], blog }, [
      ...permissions,
      "blog.read",
      "blog.write"
    ]);
    const publishedAt = new Date("2020-11-24T16:45:00Z");
    expect(issue.mock.calls[0]?.[0]).toMatchObject({
      page: { publishedAt, blogPost: { publishedAt } }
    });
    expect(source).toMatchObject({ publishedAt: current, blogPost: { publishedAt: current } });
  });
  it("requires staff permissions, the page domain and a matching trusted origin", () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, PrivatePreviewController.prototype.create)).toEqual(
      ["pages.read", "pages.write"]
    );
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, PrivatePreviewController.prototype.create)
    ).toBeUndefined();
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PrivatePreviewController.prototype.read)).toBe(true);
    expect(() => authorizePrivatePreview("BLOG_POST", input, permissions)).toThrow(
      ForbiddenException
    );
    expect(() => authorizePrivatePreview("FEATURE_DETAIL", input, permissions)).toThrow(
      ForbiddenException
    );
    expect(() => authorizePrivatePreview("HOME", input, permissions.slice(0, 2))).toThrow(
      ForbiddenException
    );
    const env: Record<string, string> = {
      ADMIN_SITE_URL: "http://192.168.0.4:3001",
      PUBLIC_SITE_URL: "http://192.168.0.4:3000",
      APP_ENV: "local"
    };
    const guard = new PrivatePreviewOriginGuard({ get: (k: string) => env[k] } as never);
    const origin = (value?: string) =>
      guard.canActivate({
        switchToHttp: () => ({ getRequest: () => ({ headers: { origin: value } }) })
      } as never);
    expect(origin("http://localhost:3001")).toBe(true);
    expect(origin(env.ADMIN_SITE_URL)).toBe(true);
    expect(() => origin()).toThrow(ForbiddenException);
    expect(() => origin("http://localhost:3000")).toThrow(ForbiddenException);
    expect(() => origin("http://localhost.evil.test:3001")).toThrow(ForbiddenException);
    env.APP_ENV = "production";
    expect(() => origin("http://localhost:3001")).toThrow(ForbiddenException);
  });
  it("rejects arbitrary fields, renderer identity changes and duplicate or foreign subjects", async () => {
    const parse = (value: unknown) =>
      strictValidationPipe(CreatePrivatePreviewDto).transform(value, { type: "body" });
    await expect(parse(input)).resolves.toMatchObject(input);
    const draft = input.drafts[0]!;
    await expect(
      parse({ ...input, drafts: [{ ...draft, rendererDefinitionId: "other" }] })
    ).rejects.toThrow(BadRequestException);
    await expect(parse({ ...input, drafts: [draft, draft] })).rejects.toThrow(BadRequestException);
    await expect(parse({ ...input, language: "de" })).rejects.toThrow(BadRequestException);
    expect(() => indexPreviewDrafts([], input.drafts)).toThrow(ConflictException);
    expect(() => indexPreviewDrafts([{ id, version: 2 }], input.drafts)).toThrow(ConflictException);
  });
  it("omits hidden sections, projects only display data and validates changed content against its original renderer", async () => {
    const section = {
      id,
      version: 1,
      status: "ACTIVE",
      ordering: 0,
      contentAr: {},
      contentEn: {},
      config: {},
      widgetDefinition: { id: "trusted-renderer", key: "hero" }
    };
    const source = {
      id: "page",
      version: 3,
      purpose: "HOME",
      createdById: "staff",
      widgets: [
        section,
        { ...section, id: "new", status: "DRAFT" },
        {
          ...section,
          id: "code",
          widgetDefinition: { id: "code", key: "custom_code" },
          config: { javascript: "secret draft source" }
        }
      ]
    };
    const validate = vi.fn().mockResolvedValue({
      contentAr: { title: "مسودة" },
      contentEn: { title: "Validated" },
      config: {},
      auditMetadata: "private"
    });
    const issue = vi.fn();
    const media = vi.fn().mockResolvedValue(new Map());
    const parent = { id: "parent", titleAr: "المميزات", titleEn: "Features" };
    const findParent = vi.fn().mockResolvedValue(parent);
    const service = new PrivatePreviewService(
      { page: { findUnique: vi.fn().mockResolvedValue(source), findFirst: findParent } } as never,
      { validate } as never,
      { forSections: media } as never,
      { issue } as never
    );
    const content = { contentAr: { title: "مسودة" }, contentEn: { title: "Edited" }, config: {} };
    await service.create(
      "page",
      {
        ...input,
        parentId: parent.id,
        drafts: [...input.drafts, { id: "new", version: 1, visible: true, content }]
      },
      permissions
    );
    expect(validate).toHaveBeenCalledWith({ ...content, rendererDefinitionId: "trusted-renderer" });
    const snapshot = issue.mock.calls[0]![0];
    expect(findParent).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: parent.id, status: "PUBLISHED" } })
    );
    expect(snapshot.page.parent).toEqual(parent);
    expect(snapshot.page.widgets).toHaveLength(2);
    expect(snapshot.page.widgets[0]).toMatchObject({
      id: "new",
      status: "ACTIVE",
      contentEn: { title: "Validated" }
    });
    expect(snapshot.page).toMatchObject({
      titleEn: "Draft",
      indexable: false,
      seoJson: { metaTitleEn: "Preview draft" }
    });
    expect(JSON.stringify(snapshot)).not.toMatch(/createdById|auditMetadata|secret draft source/u);
    expect(media.mock.calls[0]![0].map((item: { key: string }) => item.key)).not.toContain(id);
    await expect(
      service.create("page", { ...input, expectedVersion: 2 }, permissions)
    ).rejects.toThrow(ConflictException);
    expect(issue).toHaveBeenCalledTimes(1);
  });
  it("expires a bounded Redis snapshot without storing its capability or extending its lifetime", async () => {
    const evaluate = vi.fn().mockResolvedValueOnce("OK");
    const store = new PrivatePreviewStore({ evaluate } as never, { get: () => undefined } as never);
    const { token, expiresAt } = await store.issue({ page: { id } });
    expect(token).toMatch(/^[a-zA-Z0-9_-]{43}$/u);
    const [script, [key], [value, ttl]] = evaluate.mock.calls[0]!;
    expect(script).toContain("'EX'");
    expect(ttl).toBe(previewSeconds);
    expect(JSON.stringify(evaluate.mock.calls)).not.toContain(token);
    evaluate.mockResolvedValueOnce(value);
    await expect(store.read(token)).resolves.toMatchObject({ page: { id }, expiresAt });
    expect(evaluate.mock.calls[1]![1]).toEqual([key]);
    evaluate.mockResolvedValueOnce(JSON.stringify({ expiresAt: 1 }));
    await expect(store.read(token)).rejects.toThrow(NotFoundException);
    await expect(store.read("bad")).rejects.toThrow(NotFoundException);
    evaluate.mockRejectedValueOnce(new Error("offline"));
    await expect(store.read(token)).rejects.toThrow(ServiceUnavailableException);
  });
});
