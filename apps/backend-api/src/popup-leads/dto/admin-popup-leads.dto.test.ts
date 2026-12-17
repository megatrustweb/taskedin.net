import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import {
  PopupLeadIdParamDto,
  SearchPopupLeadsDto,
  UpdatePopupLeadStatusDto
} from "./admin-popup-leads.dto.js";

const strictPipe = (type: new () => object) =>
  new ValidationPipe({
    expectedType: type,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });

describe("Admin Popup Lead DTOs", () => {
  it("normalizes the body-only search contract", async () => {
    await expect(
      strictPipe(SearchPopupLeadsDto).transform(
        {
          q: "  ada@example.test  ",
          status: "IN_PROGRESS",
          popupCampaignId: "11111111-1111-4111-8111-111111111111",
          page: "2",
          pageSize: "50",
          sort: "updatedAt",
          direction: "asc"
        },
        { type: "body", metatype: SearchPopupLeadsDto }
      )
    ).resolves.toEqual({
      q: "ada@example.test",
      status: "IN_PROGRESS",
      popupCampaignId: "11111111-1111-4111-8111-111111111111",
      page: 2,
      pageSize: 50,
      sort: "updatedAt",
      direction: "asc"
    });
  });

  it.each([10, 20, 50, 100, 200])("accepts page size %s", async (pageSize) => {
    await expect(
      strictPipe(SearchPopupLeadsDto).transform(
        { pageSize },
        { type: "body", metatype: SearchPopupLeadsDto }
      )
    ).resolves.toMatchObject({ pageSize });
  });

  it.each([
    ["pageSize", 25],
    ["status", "ARCHIVED"],
    ["sort", "email"],
    ["direction", "sideways"],
    ["popupCampaignId", "campaign"]
  ])("rejects invalid %s", async (field, value) => {
    await expect(
      strictPipe(SearchPopupLeadsDto).transform(
        { [field]: value },
        { type: "body", metatype: SearchPopupLeadsDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects unknown search fields", async () => {
    await expect(
      strictPipe(SearchPopupLeadsDto).transform(
        { email: "ada@example.test" },
        { type: "body", metatype: SearchPopupLeadsDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("accepts strict UUID params and optimistic status updates", async () => {
    const id = "22222222-2222-4222-8222-222222222222";
    await expect(
      strictPipe(PopupLeadIdParamDto).transform(
        { id },
        { type: "param", metatype: PopupLeadIdParamDto }
      )
    ).resolves.toEqual({ id });
    await expect(
      strictPipe(UpdatePopupLeadStatusDto).transform(
        { status: "RESOLVED", expectedVersion: 3 },
        { type: "body", metatype: UpdatePopupLeadStatusDto }
      )
    ).resolves.toEqual({ status: "RESOLVED", expectedVersion: 3 });
    await expect(
      strictPipe(UpdatePopupLeadStatusDto).transform(
        { status: "NEW", expectedVersion: 0, extra: true },
        { type: "body", metatype: UpdatePopupLeadStatusDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
