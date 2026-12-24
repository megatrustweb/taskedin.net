import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterEach, describe, expect, it } from "vitest";
import api from "../../package.json" with { type: "json" };
import { registerOpenApi } from "./openapi-bootstrap.js";
import type { OpenApiAppEnvironment } from "./openapi-policy.js";

describe("OpenAPI route registration", () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start(appEnvironment: OpenApiAppEnvironment, enabled: boolean) {
    const moduleRef = await Test.createTestingModule({}).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    const registered = registerOpenApi(app, { apiPrefix: "api/v1", appEnvironment, enabled });
    await app.listen(0);
    return { baseUrl: await app.getUrl(), registered };
  }

  it("does not mount documentation while disabled", async () => {
    const { baseUrl, registered } = await start("development", false);

    expect(registered).toBe(false);
    await expect(fetch(`${baseUrl}/api/v1/docs-json`)).resolves.toMatchObject({ status: 404 });
  }, 20_000);

  it("mounts documentation only when explicitly enabled in development", async () => {
    const { baseUrl, registered } = await start("development", true);

    expect(registered).toBe(true);
    const response = await fetch(`${baseUrl}/api/v1/docs-json`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ info: { version: api.version } });
  }, 20_000);

  it("retains runtime defense in depth for deployed environments", async () => {
    const { baseUrl, registered } = await start("staging", true);

    expect(registered).toBe(false);
    await expect(fetch(`${baseUrl}/api/v1/docs-json`)).resolves.toMatchObject({ status: 404 });
  }, 20_000);
});
