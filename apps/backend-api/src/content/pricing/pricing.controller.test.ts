import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { PERMISSIONS_KEY } from "../../common/decorators/permissions.decorator.js";
import { classifyPublicMutation } from "../../common/cache/public-content-mutation.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PricingController } from "./pricing.controller.js";
import {
  PricingPlanDto,
  PricingModuleDeleteDto,
  PricingModuleDto,
  PricingVersionDto
} from "./pricing.dto.js";

const names = { nameAr: "البداية", nameEn: "Starter" };
const body = { type: "body" as const };

describe("Pricing admin contracts", () => {
  it.each(["pricing-modules", "pricing-plans"])(
    "invalidates public pricing on deleting %s",
    (slug) => {
      expect(classifyPublicMutation("DELETE", `/api/v1/content/${slug}/item`)).toMatchObject({
        scope: "collections",
        collections: ["pricing"]
      });
    }
  );

  it("requires pricing permissions for every route", () => {
    const controller = PricingController.prototype;
    const routes = Object.getOwnPropertyNames(controller).filter((key) => key !== "constructor");
    expect(routes).toHaveLength(12);
    expect(routes.filter((name) => name.includes("Comparison"))).toEqual(["pricingComparisonRows"]);
    for (const route of routes) {
      const method = controller[route as keyof PricingController];
      expect(Reflect.getMetadata(PERMISSIONS_KEY, method)).toEqual([
        route.startsWith("pricing") ? "pricing.read" : "pricing.write"
      ]);
    }
  });

  it("allows a new quote and removing optional fields by setting them to null", async () => {
    const dto = {
      ...names,
      quoteDescriptionAr: null,
      quoteRequestTypeId: null,
      featuresJson: { version: 1, features: [] }
    };
    await expect(strictValidationPipe(PricingPlanDto).transform(dto, body)).resolves.toMatchObject(
      dto
    );
    const module = { ...names, iconMediaId: null };
    await expect(
      strictValidationPipe(PricingModuleDto).transform(module, body)
    ).resolves.toMatchObject(module);
  });

  it.each([
    { nameEn: "  " },
    { nameAr: "<b>Starter</b>" },
    { pricingType: "VARIABLE" },
    { pricingType: null },
    { currency: "TBD" },
    { monthlyPrice: "-1" },
    { yearlyPrice: "3.4e2" },
    { monthlyPrice: 42 },
    { yearlyPriceBeforeDiscount: {} },
    { moduleIds: ["m", "m"] },
    { moduleIds: [null] },
    { showTrialButton: null },
    { quoteDescriptionAr: "<iframe>" },
    { unexpected: true }
  ])("rejects malformed or unrecognized pricing data %j", async (values) => {
    await expect(
      strictValidationPipe(PricingPlanDto).transform({ ...names, ...values }, body)
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("accepts gallery icons and nullable destinations but rejects arbitrary icon markup", async () => {
    const pipe = strictValidationPipe(PricingModuleDto);
    const module = { ...names, iconKey: "clock", linkPageId: "internal", linkUrl: null };
    await expect(pipe.transform(module, body)).resolves.toMatchObject(module);
    for (const invalid of [
      { iconKey: "<svg />" },
      { iconKey: "not in gallery" },
      { linkPageId: "../page" },
      { linkUrl: ["https://example.test"] }
    ]) {
      await expect(pipe.transform({ ...names, ...invalid }, body)).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
  });

  it("allows only an exact usage confirmation token for module deletion", async () => {
    const pipe = strictValidationPipe(PricingModuleDeleteDto);
    const query = { type: "query" as const };
    const version = { updatedAt: "2026-11-01T12:00:00.000Z" };
    const data = { ...version, usageVersion: "a".repeat(64) };
    await expect(pipe.transform(data, query)).resolves.toMatchObject(data);
    for (const invalid of [{ force: "true" }, { usageVersion: "true" }, { usageVersion: "" }]) {
      await expect(pipe.transform({ ...version, ...invalid }, query)).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
  });

  it("requires a valid timestamp before deletion", async () => {
    const pipe = strictValidationPipe(PricingVersionDto);
    const query = { type: "query" as const };
    await expect(
      pipe.transform({ updatedAt: "2026-11-01T12:00:00.000Z" }, query)
    ).resolves.toBeInstanceOf(PricingVersionDto);
    for (const invalid of [
      {},
      { updatedAt: "bad" },
      { updatedAt: "2026-11-01T12:00:00.000Z", force: true }
    ]) {
      await expect(pipe.transform(invalid, query)).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});
