import "reflect-metadata";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import type { NextFunction, Response } from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { AllExceptionsFilter } from "../common/filters/all-exceptions.filter.js";
import { PermissionsGuard } from "../common/guards/permissions.guard.js";
import { safeValidationException } from "../common/validation/safe-validation-error.js";
import { FormsController } from "./forms.controller.js";
import { FormsService } from "./forms.service.js";

describe("FormsController runtime validation", () => {
  let app: INestApplication;
  const createRequestType = vi.fn((dto: unknown) => dto);
  const updateRequestType = vi.fn((_id: string, dto: unknown) => dto);
  const valid = { key: "test_type", labelAr: "اختبار", labelEn: "Test" };
  const updatedAt = "2026-12-17T11:10:30.101Z";

  async function save(method: "POST" | "PATCH", values: Record<string, unknown>, writer = true) {
    const path = method === "POST" ? "/forms/request-types" : "/forms/request-types/type";
    return fetch(`${await app.getUrl()}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-test-role": writer ? "writer" : "reader" },
      body: JSON.stringify({ ...valid, ...values })
    });
  }

  beforeEach(() => {
    createRequestType.mockClear();
    updateRequestType.mockClear();
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FormsController],
      providers: [{ provide: FormsService, useValue: { createRequestType, updateRequestType } }]
    }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: StaffRequest, _res: Response, next: NextFunction) => {
      const permissions =
        req.headers["x-test-role"] === "reader" ? ["forms.read"] : ["forms.types.write"];
      Object.assign(req, { staff: { id: "tester", permissions } });
      next();
    });
    app.useGlobalGuards(new PermissionsGuard(new Reflector()));
    app.useGlobalPipes(
      new ValidationPipe({
        exceptionFactory: safeValidationException,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0, "127.0.0.1");
  });

  afterAll(async () => {
    await app?.close();
  });

  it("returns a structured 400 before an invalid request type reaches the service", async () => {
    const response = await save("POST", { key: 42, unexpected: true });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "VALIDATION_FAILED",
      issues: expect.arrayContaining([
        { code: "INVALID_TYPE", path: "key" },
        { code: "INVALID", path: "unexpected" }
      ])
    });
    expect(createRequestType).not.toHaveBeenCalled();
  });

  it.each(["POST", "PATCH"] as const)("requires forms.types.write on %s", async (method) => {
    expect((await save(method, { ordering: 0 }, false)).status).toBe(403);
    expect(createRequestType).not.toHaveBeenCalled();
    expect(updateRequestType).not.toHaveBeenCalled();
  });

  it.each([{}, { ordering: 0 }, { ordering: 2_147_483_647 }])(
    "accepts a request type with %j",
    async (values) => {
      const response = await save("POST", values);
      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toEqual({ ...valid, ...values });
      expect(createRequestType).toHaveBeenCalledWith(expect.objectContaining(valid), "tester");
    }
  );

  it("forwards the edit precondition and explicit false with the order", async () => {
    const changes = { isActive: false, ordering: 2, updatedAt };
    const response = await save("PATCH", changes);
    expect(response.status).toBe(200);
    expect(updateRequestType).toHaveBeenCalledWith(
      "type",
      expect.objectContaining(changes),
      "tester"
    );
  });

  it.each([
    { ordering: -1 },
    { ordering: 2_147_483_648 },
    { ordering: 1.5 },
    { ordering: null },
    { ordering: "2" },
    { labelAr: "   " },
    { labelEn: "a".repeat(161) }
  ])("rejects invalid input %j on both writes", async (values) => {
    for (const method of ["POST", "PATCH"] as const) {
      const response = await save(method, values);
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_FAILED" });
    }
    expect(createRequestType).not.toHaveBeenCalled();
    expect(updateRequestType).not.toHaveBeenCalled();
  });

  it("rejects invalid keys, protected fields and malformed preconditions", async () => {
    for (const values of [
      { key: "bad key" },
      { key: "a".repeat(81) },
      { isActive: false },
      { updatedAt }
    ]) {
      expect((await save("POST", values)).status).toBe(400);
    }
    for (const values of [{ updatedAt: null }, { updatedAt: "invalid" }, { isActive: null }]) {
      expect((await save("PATCH", values)).status).toBe(400);
    }
    expect(createRequestType).not.toHaveBeenCalled();
    expect(updateRequestType).not.toHaveBeenCalled();
  });
});
