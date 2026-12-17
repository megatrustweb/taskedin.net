import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { popupCampaignWriteSchema } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  CheckPopupTargetConflictsDto,
  CreatePopupDto,
  DuplicatePopupDto,
  ListPopupsQueryDto,
  PopupIdParamDto,
  PopupTypeParamDto,
  WritePopupTypeDefaultsDto,
  PopupVersionDto,
  PopupVersionQueryDto,
  UpdatePopupDto
} from "./popups.dto.js";

const strictPipe = (type: new () => object) =>
  new ValidationPipe({
    expectedType: type,
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true
  });

describe("popup DTOs", () => {
  it("rejects unknown types, invalid versions and extra fields in default snapshots", async () => {
    await expect(
      strictPipe(PopupTypeParamDto).transform(
        { kind: "CUSTOM" },
        { type: "param", metatype: PopupTypeParamDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
    const dto = { expectedVersion: 0, defaults: { ...validPopupBody(), kind: "OFFER" } };
    const parse = (body: unknown) =>
      strictPipe(WritePopupTypeDefaultsDto).transform(body, {
        type: "body",
        metatype: WritePopupTypeDefaultsDto
      });
    await expect(parse(dto)).resolves.toMatchObject(dto);
    await expect(parse({ ...dto, expectedVersion: -1 })).rejects.toBeInstanceOf(
      BadRequestException
    );
    await expect(
      parse({ ...dto, defaults: { ...dto.defaults, status: "ACTIVE" } })
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it("keeps explicit primitive Swagger types for the tsx runtime without emitted design metadata", () => {
    const source = readFileSync(new URL("./popups.dto.ts", import.meta.url), "utf8");
    expect(source.match(/@ApiProperty\(\{ type: String, maxLength: 160 \}\)/g)).toHaveLength(4);
    expect(source).toContain("@ApiProperty({ type: Number, minimum: 0, maximum: 1000 })");
    expect(source).toContain(
      "@ApiProperty({ type: Number, minimum: 0, maximum: 60000, default: 3000 })"
    );
    expect(source.match(/@ApiProperty\(\{ type: Number, minimum: 1 \}\)/g)).toHaveLength(3);
  });

  it.each([
    [CreatePopupDto, "nameAr", String],
    [CreatePopupDto, "nameEn", String],
    [CreatePopupDto, "priority", Number],
    [CreatePopupDto, "delayMs", Number],
    [DuplicatePopupDto, "nameAr", String],
    [DuplicatePopupDto, "nameEn", String],
    [PopupVersionDto, "expectedVersion", Number]
  ] as const)("declares an explicit Swagger runtime type for %s.%s", (dto, key, type) => {
    const metadata = Reflect.getMetadata("swagger/apiModelProperties", dto.prototype, key) as
      | { type?: unknown }
      | undefined;
    expect(metadata?.type).toBe(type);
  });

  it("normalizes the allowlisted list filters and pagination", async () => {
    const result = (await strictPipe(ListPopupsQueryDto).transform(
      {
        q: "  launch  ",
        status: "ACTIVE",
        targetMode: "SELECTED_PAGES",
        page: "2",
        pageSize: "200",
        sort: "priority",
        direction: "desc"
      },
      { type: "query", metatype: ListPopupsQueryDto }
    )) as ListPopupsQueryDto;

    expect(result).toEqual({
      q: "launch",
      status: "ACTIVE",
      targetMode: "SELECTED_PAGES",
      page: 2,
      pageSize: 200,
      sort: "priority",
      direction: "desc"
    });
  });

  it.each([10, 20, 50, 100, 200])("accepts page size %s", async (pageSize) => {
    await expect(
      strictPipe(ListPopupsQueryDto).transform(
        { pageSize: String(pageSize) },
        { type: "query", metatype: ListPopupsQueryDto }
      )
    ).resolves.toMatchObject({ pageSize });
  });

  it.each([
    ["pageSize", "25"],
    ["sort", "createdById"],
    ["direction", "sideways"],
    ["status", "PAUSED"],
    ["targetMode", "SOME_PAGES"]
  ])("rejects invalid %s", async (key, value) => {
    await expect(
      strictPipe(ListPopupsQueryDto).transform(
        { [key]: value },
        { type: "query", metatype: ListPopupsQueryDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects unknown list keys", async () => {
    await expect(
      strictPipe(ListPopupsQueryDto).transform(
        { secret: "no" },
        { type: "query", metatype: ListPopupsQueryDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("validates UUID params and coerces positive versions", async () => {
    await expect(
      strictPipe(PopupIdParamDto).transform(
        { id: "11111111-1111-4111-8111-111111111111" },
        { type: "param", metatype: PopupIdParamDto }
      )
    ).resolves.toMatchObject({ id: "11111111-1111-4111-8111-111111111111" });
    await expect(
      strictPipe(PopupVersionQueryDto).transform(
        { expectedVersion: "7" },
        { type: "query", metatype: PopupVersionQueryDto }
      )
    ).resolves.toMatchObject({ expectedVersion: 7 });
    await expect(
      strictPipe(PopupVersionDto).transform(
        { expectedVersion: 0 },
        { type: "body", metatype: PopupVersionDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("defaults a missing create kind downstream but requires an explicit update kind", async () => {
    const create = validPopupBody();
    const transformed = await strictPipe(CreatePopupDto).transform(create, {
      type: "body",
      metatype: CreatePopupDto
    });
    expect(transformed).toHaveProperty("kind", "OFFER");
    expect(popupCampaignWriteSchema.parse(transformed)).toHaveProperty("kind", "OFFER");
    await expect(
      strictPipe(CreatePopupDto).transform(
        { ...create, kind: "CONTACT_FORM" },
        { type: "body", metatype: CreatePopupDto }
      )
    ).resolves.toHaveProperty("kind", "CONTACT_FORM");
    await expect(
      strictPipe(UpdatePopupDto).transform(
        { ...create, expectedVersion: 1 },
        { type: "body", metatype: UpdatePopupDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("accepts only the strict target-conflict diagnostic payload", async () => {
    const payload = {
      campaignId: "11111111-1111-4111-8111-111111111111",
      targetMode: "SELECTED_PAGES",
      targetPageIds: ["22222222-2222-4222-8222-222222222222"]
    };
    await expect(
      strictPipe(CheckPopupTargetConflictsDto).transform(payload, {
        type: "body",
        metatype: CheckPopupTargetConflictsDto
      })
    ).resolves.toEqual(payload);
    await expect(
      strictPipe(CheckPopupTargetConflictsDto).transform(
        { ...payload, unexpected: true },
        { type: "body", metatype: CheckPopupTargetConflictsDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

function validPopupBody() {
  const localizedContent = {
    headline: "National Day <highlight>offer</highlight>",
    description: "A managed offer.",
    benefits: [{ id: "managed-benefit", text: "Managed benefit" }],
    ctaLabel: "Subscribe now",
    dismissLabel: "Don't show again",
    closeLabel: "Close popup",
    imageAlt: "Campaign illustration"
  };
  return {
    nameAr: "حملة",
    nameEn: "Campaign",
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    priority: 0,
    delayMs: 3000,
    contentAr: localizedContent,
    contentEn: localizedContent,
    config: {
      destination: { kind: "page", pageId: "page-home" },
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    sharedMediaId: null,
    mediaIdAr: null,
    mediaIdEn: null
  };
}
