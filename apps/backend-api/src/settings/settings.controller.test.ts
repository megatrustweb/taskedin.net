import { BadRequestException } from "@nestjs/common";
import { describe, it, expect } from "vitest";
import { UpdateSiteSettingsDto } from "./dto/settings.dto.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { SettingsController } from "./settings.controller.js";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";

describe("Settings endpoint policies", () => {
  it.each([
    { landingPageId: "https://example.org" },
    { analyticsEvents: ["forms", "forms"] },
    { analyticsEvents: ["email"] },
    { analyticsEvents: null }
  ])("validates launch and event input %o", async (body) => {
    await expect(
      strictValidationPipe(UpdateSiteSettingsDto).transform(body, { type: "body" })
    ).rejects.toThrow(BadRequestException);
  });
  it("keeps branding access separate from navigation permissions", () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, SettingsController.prototype.branding)).toEqual([
      "branding.read"
    ]);
    expect(
      Reflect.getMetadata(PERMISSIONS_KEY, SettingsController.prototype.updateBranding)
    ).toEqual(["branding.write"]);
  });

  it("checks site permissions independently of branding", () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, SettingsController.prototype.site)).toEqual([
      "settings.read"
    ]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, SettingsController.prototype.updateSite)).toEqual([
      "settings.write"
    ]);
  });
  it("allows clearing a launch override and disabling all tracking groups", async () => {
    const body = { landingPageId: null, analyticsEvents: [] };
    await expect(
      strictValidationPipe(UpdateSiteSettingsDto).transform(body, { type: "body" })
    ).resolves.toMatchObject(body);
  });
});
