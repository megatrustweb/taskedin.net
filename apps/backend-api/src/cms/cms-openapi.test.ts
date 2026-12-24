import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { OpenAPIObject } from "@nestjs/swagger";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { NavigationController } from "../navigation/navigation.controller.js";
import { PublicCustomCodeController } from "../public/public-custom-code.controller.js";
import { PublicCustomCodeService } from "../public/public-custom-code.service.js";
import { SettingsController } from "../settings/settings.controller.js";
import { SettingsService } from "../settings/settings.service.js";
import { BlocksController } from "./blocks/blocks.controller.js";
import { BlocksService } from "./blocks/blocks.service.js";
import { PageCompositionService } from "./composition/page-composition.service.js";
import { TemplateCompositionService } from "./composition/template-composition.service.js";
import { PagesController } from "./pages/pages.controller.js";
import { PagesService } from "./pages/pages.service.js";
import { PopupsController } from "./popups/popups.controller.js";
import { PopupsService } from "./popups/popups.service.js";
import { PopupTypeDefaultsService } from "./popups/popup-type-defaults.service.js";
import { TemplatesController } from "./templates/templates.controller.js";
import { TemplatesService } from "./templates/templates.service.js";

type DocumentedMethod = "post" | "patch" | "put";

function requestSchemaRef(
  document: OpenAPIObject,
  path: string,
  method: DocumentedMethod
): string | undefined {
  const requestBody = document.paths[path]?.[method]?.requestBody;
  if (!requestBody || "$ref" in requestBody) return undefined;
  const schema = requestBody.content["application/json"]?.schema;
  return schema && "$ref" in schema ? schema.$ref : undefined;
}

function propertySchema(document: OpenAPIObject, dtoName: string, propertyName: string) {
  const schema = document.components?.schemas?.[dtoName];
  if (!schema || "$ref" in schema) return undefined;
  return schema.properties?.[propertyName];
}

function requiredProperties(document: OpenAPIObject, dtoName: string): string[] {
  const schema = document.components?.schemas?.[dtoName];
  return schema && !("$ref" in schema) ? (schema.required ?? []) : [];
}

describe("CMS real-controller OpenAPI request schemas", () => {
  let app: INestApplication;
  let document: OpenAPIObject;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        BlocksController,
        PagesController,
        PopupsController,
        TemplatesController,
        SettingsController,
        NavigationController,
        PublicCustomCodeController
      ],
      providers: [
        { provide: BlocksService, useValue: {} },
        { provide: PagesService, useValue: {} },
        { provide: PopupsService, useValue: {} },
        { provide: PopupTypeDefaultsService, useValue: {} },
        { provide: PageCompositionService, useValue: {} },
        { provide: TemplatesService, useValue: {} },
        { provide: TemplateCompositionService, useValue: {} },
        { provide: SettingsService, useValue: {} },
        { provide: PublicCustomCodeService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: {} },
        { provide: PublicReadCacheService, useValue: {} }
      ]
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
    document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle("Taskedin CMS OpenAPI test").build()
    );
  });

  afterAll(async () => app?.close());

  it.each([
    ["patch", "/api/v1/cms/blocks/{id}", "UpdateBlockDefaultsDto"],
    ["post", "/api/v1/cms/templates", "CreateTemplateDto"],
    ["patch", "/api/v1/cms/templates/{id}", "UpdateTemplateDto"],
    ["post", "/api/v1/cms/popups", "CreatePopupDto"],
    ["put", "/api/v1/cms/popups/types/{kind}", "WritePopupTypeDefaultsDto"],
    ["post", "/api/v1/cms/popups/check-target-conflicts", "CheckPopupTargetConflictsDto"],
    ["patch", "/api/v1/cms/popups/{id}", "UpdatePopupDto"],
    ["post", "/api/v1/cms/popups/{id}/duplicate", "DuplicatePopupDto"],
    ["post", "/api/v1/cms/popups/{id}/activate", "PopupVersionDto"],
    ["post", "/api/v1/cms/popups/{id}/deactivate", "PopupVersionDto"],
    ["post", "/api/v1/cms/popups/{id}/archive", "PopupVersionDto"],
    ["post", "/api/v1/cms/popups/{id}/reset-dismissal", "PopupVersionDto"],
    ["post", "/api/v1/cms/pages/{id}/sections", "AddPageSectionDto"],
    ["patch", "/api/v1/cms/pages/{id}/sections/{sectionId}", "UpdatePageSectionDto"],
    ["post", "/api/v1/cms/pages/blogs", "CreateBlogPageDto"],
    ["patch", "/api/v1/cms/pages/blogs/{id}/taxonomy", "UpdateBlogPageTaxonomyDto"],
    ["patch", "/api/v1/settings/branding", "UpdateBrandingSettingsDto"],
    ["post", "/api/v1/navigation/items", "CreateNavigationItemDto"],
    ["patch", "/api/v1/navigation/items/{id}", "UpdateNavigationItemDto"],
    ["patch", "/api/v1/cms/pages/bulk-status", "BulkPageStatusDto"]
  ] as const)("documents %s %s with %s", (method, path, dtoName) => {
    expect(document.paths[path]?.[method]).toBeDefined();
    expect(requestSchemaRef(document, path, method)).toBe(`#/components/schemas/${dtoName}`);
  });

  it("documents an optional date-time for Blog creation and versioned settings", () => {
    for (const name of ["CreateBlogPageDto", "UpdateBlogPageTaxonomyDto"]) {
      expect(propertySchema(document, name, "publishedAt")).toMatchObject({
        type: "string",
        format: "date-time"
      });
      expect(requiredProperties(document, name)).not.toContain("publishedAt");
    }
    expect(requiredProperties(document, "CreateBlogPageDto")).toEqual(
      expect.arrayContaining(["titleAr", "titleEn", "slugAr", "slugEn"])
    );
    expect(requiredProperties(document, "UpdateBlogPageTaxonomyDto")).toContain("expectedVersion");
  });

  it("documents optional nullable Page Section config", () => {
    expect(propertySchema(document, "UpdatePageSectionDto", "config")).toEqual({
      type: "object",
      nullable: true,
      additionalProperties: true
    });
    expect(requiredProperties(document, "UpdatePageSectionDto")).not.toContain("config");
  });

  it("documents popup kind as optional on create and required on update", () => {
    expect(propertySchema(document, "CreatePopupDto", "kind")).toMatchObject({
      enum: ["OFFER", "CONTACT_FORM"],
      default: "OFFER"
    });
    expect(requiredProperties(document, "CreatePopupDto")).not.toContain("kind");
    expect(propertySchema(document, "UpdatePopupDto", "kind")).toMatchObject({
      enum: ["OFFER", "CONTACT_FORM"]
    });
    expect(requiredProperties(document, "UpdatePopupDto")).toContain("kind");
  });

  it("documents the strict popup target-conflict diagnostic scope", () => {
    expect(requiredProperties(document, "CheckPopupTargetConflictsDto")).toEqual([
      "targetMode",
      "targetPageIds"
    ]);
    expect(propertySchema(document, "CheckPopupTargetConflictsDto", "campaignId")).toMatchObject({
      type: "string",
      format: "uuid"
    });
  });

  it("documents the focused public custom-code source contract", () => {
    const operation = document.paths["/api/v1/public/custom-code/{pageWidgetId}"]?.get;

    expect(operation).toBeDefined();
    expect(operation?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ in: "path", name: "pageWidgetId", required: true }),
        expect.objectContaining({ in: "query", name: "language", required: true })
      ])
    );
  });

  it.each([
    "/api/v1/cms/widgets",
    "/api/v1/cms/widgets/{id}",
    "/api/v1/cms/pages/{id}/widgets",
    "/api/v1/cms/pages/{id}/widgets/{sectionId}"
  ])("does not expose retired Admin composition path %s", (path) => {
    expect(document.paths[path]).toBeUndefined();
  });

  it.each(["themeConfig", "headerConfig"])(
    "documents UpdateBrandingSettingsDto.%s as an optional object",
    (propertyName) => {
      expect(propertySchema(document, "UpdateBrandingSettingsDto", propertyName)).toEqual({
        type: "object",
        additionalProperties: true
      });
      expect(requiredProperties(document, "UpdateBrandingSettingsDto")).not.toContain(propertyName);
    }
  );
});
