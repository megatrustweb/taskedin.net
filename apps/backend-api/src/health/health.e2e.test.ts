import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AllExceptionsFilter } from "../common/filters/all-exceptions.filter.js";
import { PrismaService } from "../database/prisma.service.js";

describe("Health route", () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL ??= "postgresql://taskedin:taskedin@localhost:5432/taskedin_cms";
    process.env.JWT_SECRET ??= "phase5b-test-jwt-secret";
    process.env.PASSWORD_RESET_TOKEN_SECRET ??= "phase5b-password-reset-token-secret-for-tests";
    process.env.ODOO_SYNC_ENABLED = "false";

    const { AppModule } = await import("../app.module.js");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: vi.fn(),
        $disconnect: vi.fn(),
        staffUser: {
          findUnique: vi.fn()
        }
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0);
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it("returns ok through the real Nest app and global guards", async () => {
    const response = await fetch(`${await app.getUrl()}/api/v1/health`);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      service: "backend-api",
      status: "ok",
      phase: "phase-2"
    });
  });
});
