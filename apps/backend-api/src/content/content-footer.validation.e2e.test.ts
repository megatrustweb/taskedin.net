import "reflect-metadata";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { AllExceptionsFilter } from "../common/filters/all-exceptions.filter.js";
import { safeValidationException } from "../common/validation/safe-validation-error.js";
import { PrismaService } from "../database/prisma.service.js";
import { FooterController } from "../footer/footer.controller.js";
import { ContentController } from "./content.controller.js";
import { ContentService } from "./content.service.js";

describe("Content and Footer runtime validation", () => {
  let app: INestApplication;
  const createFeatureCategory = vi.fn((dto: unknown) => dto);
  const createFooterSection = vi.fn().mockResolvedValue({ id: "footer-1" });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ContentController, FooterController],
      providers: [
        { provide: ContentService, useValue: { createFeatureCategory } },
        {
          provide: PrismaService,
          useValue: { footerSection: { create: createFooterSection } }
        },
        { provide: AuditService, useValue: { write: vi.fn() } },
        { provide: PublicReadCacheService, useValue: { invalidate: vi.fn() } }
      ]
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        exceptionFactory: safeValidationException,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0);
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([
    ["/content/feature-categories", createFeatureCategory],
    ["/footer/sections", createFooterSection]
  ])("returns 400 before invalid input reaches %s persistence", async (path, persistence) => {
    const response = await fetch(`${await app.getUrl()}${path}`, {
      body: JSON.stringify({ unexpected: true }),
      headers: { "content-type": "application/json" },
      method: "POST"
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_FAILED" });
    expect(persistence).not.toHaveBeenCalled();
  });
});
