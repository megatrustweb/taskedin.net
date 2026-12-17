import "reflect-metadata";

import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { describe, expect, it, vi } from "vitest";

import { IS_PUBLIC_KEY } from "../common/decorators/permissions.decorator.js";
import { PublicPopupLeadDto } from "./dto/public-popup-lead.dto.js";
import { PublicPopupLeadsController } from "./public-popup-leads.controller.js";

describe("PublicPopupLeadsController", () => {
  it("exposes one public throttled POST with the strict OpenAPI body", () => {
    const handler = PublicPopupLeadsController.prototype.submit;
    expect(Reflect.getMetadata(PATH_METADATA, PublicPopupLeadsController)).toBe(
      "public/popup-leads"
    );
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PublicPopupLeadsController)).toBe(true);
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.POST);
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe("/");
    expect(Reflect.getMetadata("THROTTLER:LIMITdefault", handler)).toBe(10);
    expect(Reflect.getMetadata("THROTTLER:TTLdefault", handler)).toBe(60_000);
    expect(Reflect.getMetadata("swagger/apiParameters", handler)).toContainEqual(
      expect.objectContaining({ in: "body", type: PublicPopupLeadDto })
    );
  });

  it("delegates only the validated DTO", async () => {
    const service = { submit: vi.fn().mockResolvedValue({ id: "lead" }) };
    const controller = new PublicPopupLeadsController(
      service as unknown as ConstructorParameters<typeof PublicPopupLeadsController>[0]
    );
    const dto = Object.assign(new PublicPopupLeadDto(), { firstName: "Ada" });

    await expect(controller.submit(dto)).resolves.toEqual({ id: "lead" });
    expect(service.submit).toHaveBeenCalledWith(dto);
  });
});
