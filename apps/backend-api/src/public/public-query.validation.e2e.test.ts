import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AllExceptionsFilter } from "../common/filters/all-exceptions.filter.js";
import { PublicController } from "./public.controller.js";
import { PublicService } from "./public.service.js";

describe("PublicController scalar query validation", () => {
  let app: INestApplication;
  const pageByPath = vi.fn().mockResolvedValue({ page: {} });
  const notFoundPage = vi.fn().mockResolvedValue({ page: {} });
  const redirectByPath = vi.fn().mockResolvedValue({ targetPath: "/new" });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicController],
      providers: [
        {
          provide: PublicService,
          useValue: {
            pageByPath,
            notFoundPage,
            redirectByPath
          }
        }
      ]
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function expectSafe400(path: string) {
    const response = await fetch(`${await app.getUrl()}${path}`);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "VALIDATION_FAILED",
      issues: expect.any(Array)
    });
  }

  it.each([
    "/public/page-by-path?path=%2Fone&path=%2Ftwo",
    "/public/page-by-path?path%5B%5D=%2Fone",
    "/public/page-by-path?path%5Bvalue%5D=%2Fone",
    `/public/page-by-path?path=%2F${"a".repeat(2_049)}`
  ])("returns a safe 400 for nonscalar or oversized Page path %s", async (path) => {
    await expectSafe400(path);
    expect(pageByPath).not.toHaveBeenCalled();
  });

  it.each([
    "/public/not-found?language=fr",
    "/public/not-found?language=ar&language=en",
    "/public/redirect?path=%2Fold&language=fr",
    "/public/redirect?path=%2Fold&language=ar&language=en"
  ])("returns a safe 400 for invalid or repeated language %s", async (path) => {
    await expectSafe400(path);
    expect(notFoundPage).not.toHaveBeenCalled();
    expect(redirectByPath).not.toHaveBeenCalled();
  });

  it("passes only validated scalar values and preserves the root default", async () => {
    const baseUrl = await app.getUrl();

    await expect(fetch(`${baseUrl}/public/page-by-path`)).resolves.toMatchObject({ status: 200 });
    await expect(fetch(`${baseUrl}/public/page-by-path?path=%2Ffeatures`)).resolves.toMatchObject({
      status: 200
    });
    await expect(fetch(`${baseUrl}/public/not-found?language=ar`)).resolves.toMatchObject({
      status: 200
    });
    await expect(
      fetch(`${baseUrl}/public/redirect?path=%2Fold&language=en`)
    ).resolves.toMatchObject({ status: 200 });

    expect(pageByPath).toHaveBeenNthCalledWith(1, "/");
    expect(pageByPath).toHaveBeenNthCalledWith(2, "/features");
    expect(notFoundPage).toHaveBeenCalledWith("ar");
    expect(redirectByPath).toHaveBeenCalledWith("/old", "en");
  });
});
