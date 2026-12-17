import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";

import { UpdateSiteSettingsDto } from "./settings.dto.js";

describe("UpdateSiteSettingsDto public page loader setting", () => {
  it("accepts an explicit boolean loader preference", async () => {
    const dto = plainToInstance(UpdateSiteSettingsDto, { publicPageLoaderEnabled: false });

    await expect(
      validate(dto, { forbidNonWhitelisted: true, whitelist: true })
    ).resolves.toHaveLength(0);
  });

  it("rejects string values instead of coercing the loader preference", async () => {
    const dto = plainToInstance(UpdateSiteSettingsDto, { publicPageLoaderEnabled: "false" });

    expect(
      (await validate(dto, { forbidNonWhitelisted: true, whitelist: true })).map(
        (error) => error.property
      )
    ).toContain("publicPageLoaderEnabled");
  });
});
