import "reflect-metadata";

import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";

import { PERMISSIONS_KEY } from "../../../common/decorators/permissions.decorator.js";
import { TemplatesController } from "../templates.controller.js";
import {
  CreateTemplateDto,
  ListTemplatesQueryDto,
  SetTemplateStatusDto,
  TemplateIdParamDto,
  UpdateTemplateDto
} from "./templates.dto.js";

describe("Templates DTO validation", () => {
  it("normalizes supported list filters", async () => {
    const dto = plainToInstance(ListTemplatesQueryDto, {
      search: "  home  ",
      purpose: "HOME",
      status: "ACTIVE",
      kind: "SYSTEM",
      page: "2",
      pageSize: "50"
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto).toMatchObject({ search: "home", page: 2, pageSize: 50 });
  });

  it("requires a valid purpose and bilingual metadata on create", async () => {
    const dto = plainToInstance(CreateTemplateDto, {
      key: "home-copy",
      nameAr: "",
      nameEn: "Home Copy",
      purpose: "UNKNOWN"
    });

    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["nameAr", "purpose"])
    );
  });

  it("requires UUID params and positive version preconditions", async () => {
    const params = plainToInstance(TemplateIdParamDto, { id: "not-a-uuid" });
    const update = plainToInstance(UpdateTemplateDto, { expectedVersion: 0 });
    const status = plainToInstance(SetTemplateStatusDto, {
      status: "REMOVED",
      expectedVersion: 0
    });

    expect((await validate(params)).map((error) => error.property)).toContain("id");
    expect((await validate(update)).map((error) => error.property)).toContain("expectedVersion");
    expect((await validate(status)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["status", "expectedVersion"])
    );
  });
});

describe("TemplatesController route surface", () => {
  it("exposes the approved template lifecycle only", () => {
    const handlers = Object.getOwnPropertyNames(TemplatesController.prototype).filter(
      (name) => name !== "constructor"
    );

    expect(Reflect.getMetadata(PATH_METADATA, TemplatesController)).toBe("cms/templates");
    expect(handlers).toEqual([
      "list",
      "keyAvailability",
      "get",
      "create",
      "update",
      "duplicate",
      "setStatus",
      "dependencies",
      "addSection",
      "reorderSections",
      "updateSection",
      "duplicateSection",
      "setSectionVisibility",
      "removeSection"
    ]);
    expect(Reflect.getMetadata(METHOD_METADATA, TemplatesController.prototype.create)).toBe(
      RequestMethod.POST
    );
    expect(Reflect.getMetadata(METHOD_METADATA, TemplatesController.prototype.setStatus)).toBe(
      RequestMethod.PATCH
    );
    expect(Reflect.getMetadata(PERMISSIONS_KEY, TemplatesController.prototype.list)).toEqual([
      "templates.read"
    ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, TemplatesController.prototype.setStatus)).toEqual([
      "templates.write"
    ]);
  });
});
