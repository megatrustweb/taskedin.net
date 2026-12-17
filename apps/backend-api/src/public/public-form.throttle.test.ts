import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

describe("public service-request rate limit", () => {
  let app: INestApplication;
  const publicService = {
    createServiceRequest: vi.fn().mockResolvedValue({ id: "request-1" })
  };

  beforeAll(async () => {
    vi.stubEnv("PUBLIC_FORM_RATE_LIMIT_LIMIT", "2");
    vi.stubEnv("PUBLIC_FORM_RATE_LIMIT_TTL", "60");

    const [{ PublicController }, { PublicService }] = await Promise.all([
      import("./public.controller.js"),
      import("./public.service.js")
    ]);
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ limit: 100, ttl: 60_000 }])],
      controllers: [PublicController],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: PublicService, useValue: publicService }
      ]
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(0);
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  async function submit() {
    return fetch(`${await app.getUrl()}/public/forms/service-request`, {
      body: JSON.stringify({
        country: "EG",
        email: "person@example.test",
        fullName: "Example Person",
        message: "Please contact me about Taskedin.",
        phone: "+201000000000",
        requestTypeId: "11111111-1111-4111-8111-111111111111"
      }),
      headers: { "content-type": "application/json" },
      method: "POST"
    });
  }

  it("uses the validated environment ceiling before invoking the service", async () => {
    const responses = await Promise.all([submit(), submit(), submit()]);

    expect(responses.map(({ status }) => status)).toEqual([201, 201, 429]);
    expect(publicService.createServiceRequest).toHaveBeenCalledTimes(2);
    expect(responses[2]?.headers.get("retry-after")).toBe("60");
  });
});
