import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { PublicPopupLeadDto } from "./public-popup-lead.dto.js";

const strictPipe = new ValidationPipe({
  expectedType: PublicPopupLeadDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

function validBody() {
  return {
    popupCampaignId: "11111111-1111-4111-8111-111111111111",
    campaignPublicRevision: 3,
    pageId: "22222222-2222-4222-8222-222222222222",
    language: "en",
    idempotencyKey: "33333333-3333-4333-8333-333333333333",
    firstName: "  Ada  ",
    lastName: "Lovelace",
    phone: "+20 (10) 123-4567",
    email: "ada@example.test",
    companyName: "Analytical Engines",
    role: "Founder"
  };
}

describe("PublicPopupLeadDto", () => {
  it("accepts and trims only the exact six fields plus verified context", async () => {
    await expect(
      strictPipe.transform(validBody(), { type: "body", metatype: PublicPopupLeadDto })
    ).resolves.toEqual({ ...validBody(), firstName: "Ada" });
  });

  it.each(["status", "campaignNameEn", "pagePath", "attachmentMediaIds", "message"])(
    "rejects public-owned or unrelated field %s",
    async (field) => {
      await expect(
        strictPipe.transform(
          { ...validBody(), [field]: field === "attachmentMediaIds" ? [] : "not allowed" },
          { type: "body", metatype: PublicPopupLeadDto }
        )
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  );

  it.each([
    ["popupCampaignId", "campaign"],
    ["campaignPublicRevision", 0],
    ["language", "fr"],
    ["firstName", "A"],
    ["lastName", "<b>Name</b>"],
    ["phone", "+20/1234567"],
    ["email", "not-an-email"],
    ["companyName", "x"],
    ["role", "Lead\u0000"]
  ])("rejects invalid %s", async (field, value) => {
    await expect(
      strictPipe.transform(
        { ...validBody(), [field]: value },
        { type: "body", metatype: PublicPopupLeadDto }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
