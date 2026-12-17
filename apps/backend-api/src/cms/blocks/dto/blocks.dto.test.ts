import "reflect-metadata";

import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { RequestMethod } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";

import { PERMISSIONS_KEY } from "../../../common/decorators/permissions.decorator.js";
import { BlocksController } from "../blocks.controller.js";
import {
  BlockIdParamDto,
  BlockUsageQueryDto,
  ListBlocksQueryDto,
  UpdateBlockDefaultsDto
} from "./blocks.dto.js";

describe("Blocks DTO validation", () => {
  it("normalizes supported list filters", async () => {
    const dto = plainToInstance(ListBlocksQueryDto, {
      search: "  hero  ",
      category: " home ",
      family: "hero",
      status: "ACTIVE",
      page: "2",
      pageSize: "50"
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto).toMatchObject({ search: "hero", category: "home", page: 2, pageSize: 50 });
  });

  it("rejects unknown designs and invalid usage pagination", async () => {
    expect(
      await validate(plainToInstance(ListBlocksQueryDto, { family: "archived" }))
    ).toHaveLength(1);
    expect(
      await validate(plainToInstance(BlockUsageQueryDto, { page: 0, pageSize: 201 }))
    ).toHaveLength(2);
  });

  it("rejects unsupported page sizes and malformed IDs", async () => {
    const query = plainToInstance(ListBlocksQueryDto, { pageSize: "25" });
    const params = plainToInstance(BlockIdParamDto, { id: "not-a-uuid" });

    expect((await validate(query)).map((error) => error.property)).toContain("pageSize");
    expect((await validate(params)).map((error) => error.property)).toContain("id");
  });

  it("accepts only canonical boolean values for preview projection", async () => {
    const enabled = plainToInstance(ListBlocksQueryDto, { includePreview: "true" });
    const disabled = plainToInstance(ListBlocksQueryDto, { includePreview: "false" });
    const malformed = plainToInstance(ListBlocksQueryDto, { includePreview: "yes" });

    await expect(validate(enabled)).resolves.toHaveLength(0);
    await expect(validate(disabled)).resolves.toHaveLength(0);
    expect(enabled.includePreview).toBe(true);
    expect(disabled.includePreview).toBe(false);
    expect((await validate(malformed)).map((error) => error.property)).toContain("includePreview");
  });

  it("requires bilingual object defaults and expectedVersion >= 1", async () => {
    const dto = plainToInstance(UpdateBlockDefaultsDto, {
      contentAr: "invalid",
      contentEn: { title: "Title" },
      config: [],
      expectedVersion: 0
    });

    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["contentAr", "config", "expectedVersion"])
    );
  });
});

describe("BlocksController route surface", () => {
  it("requires both block and owner permissions for the usage handlers", () => {
    for (const [handler, permission] of [
      ["pageUsage", "pages.read"],
      ["templateUsage", "templates.read"]
    ] as const) {
      expect(Reflect.getMetadata(METHOD_METADATA, BlocksController.prototype[handler])).toBe(
        RequestMethod.GET
      );
      expect(Reflect.getMetadata(PERMISSIONS_KEY, BlocksController.prototype[handler])).toEqual([
        "blocks.read",
        permission
      ]);
    }
  });

  it("exposes only read and update handlers", () => {
    const handlers = Object.getOwnPropertyNames(BlocksController.prototype).filter(
      (name) => name !== "constructor"
    );

    expect(Reflect.getMetadata(PATH_METADATA, BlocksController)).toBe("cms/blocks");
    expect(handlers).toEqual(["list", "get", "pageUsage", "templateUsage", "setStatus", "update"]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, BlocksController.prototype.setStatus)).toEqual([
      "blocks.write"
    ]);
    expect(Reflect.getMetadata(METHOD_METADATA, BlocksController.prototype.setStatus)).toBe(
      RequestMethod.PATCH
    );
    expect(Reflect.getMetadata(METHOD_METADATA, BlocksController.prototype.list)).toBe(
      RequestMethod.GET
    );
    expect(Reflect.getMetadata(METHOD_METADATA, BlocksController.prototype.get)).toBe(
      RequestMethod.GET
    );
    expect(Reflect.getMetadata(METHOD_METADATA, BlocksController.prototype.update)).toBe(
      RequestMethod.PATCH
    );
    expect(Reflect.getMetadata(PERMISSIONS_KEY, BlocksController.prototype.list)).toEqual([
      "blocks.read"
    ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, BlocksController.prototype.get)).toEqual([
      "blocks.read"
    ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, BlocksController.prototype.update)).toEqual([
      "blocks.write"
    ]);
  });
});
