import "reflect-metadata";

import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { describe, expect, it, vi } from "vitest";

import { IS_PUBLIC_KEY } from "../common/decorators/permissions.decorator.js";
import { PublicCustomCodeController } from "./public-custom-code.controller.js";

describe("PublicCustomCodeController", () => {
  it("exposes one public no-store GET with an aggregate throttle ceiling", () => {
    const handler = PublicCustomCodeController.prototype.resolve;

    expect(Reflect.getMetadata(PATH_METADATA, PublicCustomCodeController)).toBe(
      "public/custom-code"
    );
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PublicCustomCodeController)).toBe(true);
    expect(Reflect.getMetadata("THROTTLER:LIMITdefault", PublicCustomCodeController)).toBe(1000);
    expect(Reflect.getMetadata("THROTTLER:TTLdefault", PublicCustomCodeController)).toBe(60_000);
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(":pageWidgetId");
    expect(Reflect.getMetadata("__headers__", handler)).toContainEqual({
      name: "Cache-Control",
      value: "no-store"
    });
  });

  it("delegates only validated path and language values", async () => {
    const service = { resolve: vi.fn().mockResolvedValue({ version: 1 }) };
    const controller = new PublicCustomCodeController(
      service as unknown as ConstructorParameters<typeof PublicCustomCodeController>[0]
    );
    const params = { pageWidgetId: "11111111-1111-4111-8111-111111111111" };
    const query = { language: "ar" as const };

    await expect(controller.resolve(params, query)).resolves.toEqual({ version: 1 });
    expect(service.resolve).toHaveBeenCalledWith(params.pageWidgetId, "ar");
  });
});
