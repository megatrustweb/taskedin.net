import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";

describe("app-download backend safety ceiling", () => {
  let app: INestApplication;
  const appDownload = {
    scan: vi.fn().mockResolvedValue({
      platform: "other",
      destinationUrl: null,
      iosUrl: "https://apps.apple.com/example",
      androidUrl: "https://play.google.com/store/apps/details?id=example"
    }),
    options: vi.fn().mockResolvedValue({
      iosUrl: "https://apps.apple.com/example",
      androidUrl: "https://play.google.com/store/apps/details?id=example"
    })
  };

  beforeAll(async () => {
    vi.stubEnv("APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT", "2");
    vi.stubEnv("APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL", "60");

    const [{ AppDownloadPublicController }, { AppDownloadService }] = await Promise.all([
      import("./app-download.public.controller.js"),
      import("./app-download.service.js")
    ]);
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ limit: 1, ttl: 60_000 }])],
      controllers: [AppDownloadPublicController],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: AppDownloadService, useValue: appDownload }
      ]
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(0);
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  async function get(path: string, spoofedAddress: string) {
    return fetch(`${await app.getUrl()}${path}`, {
      headers: { "x-forwarded-for": spoofedAddress }
    });
  }

  it.each(["scan", "options"] as const)(
    "applies the dedicated ceiling before invoking the %s service operation",
    async (operation) => {
      const path = `/public/app-download/${pageWidgetId}/${operation}`;
      const responses = await Promise.all([
        get(path, "203.0.113.10"),
        get(path, "203.0.113.11"),
        get(path, "203.0.113.12")
      ]);

      expect(responses.map(({ status }) => status)).toEqual([200, 200, 429]);
      expect(appDownload[operation]).toHaveBeenCalledTimes(2);
      expect(responses[2]?.headers.get("retry-after")).toBe("60");
    }
  );
});
