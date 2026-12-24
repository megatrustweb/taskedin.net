import "reflect-metadata";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { EmailController, EmailTestDto, SmtpProviderDto } from "./email.controller.js";
import { BadRequestException } from "@nestjs/common";
import { describe, it, vi, expect } from "vitest";
const actor = "staff-test";
const settings = { host: "smtp.example.test" };
describe("email endpoint security", () => {
  it("requires dedicated access, a trusted origin and fresh proof before changes", async () => {
    const smtp = { update: vi.fn() };
    const mfa = { stepUp: vi.fn().mockRejectedValue(new Error("denied")) };
    const ctrl = new EmailController({} as never, mfa as never, smtp as never);
    for (const handler of [ctrl.provider, ctrl.updateProvider]) {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([
        "system.read",
        "system.write",
        "system.email.configure"
      ]);
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, ctrl.updateProvider)).toContain(
      TrustedAdminOriginGuard
    );
    await expect(
      ctrl.updateProvider({ staff: { id: actor } } as never, {
        password: "example",
        version: 1,
        settings
      })
    ).rejects.toThrow("denied");
    expect(smtp.update).not.toHaveBeenCalled();
  });
  it("refuses arbitrary recipients, unversioned writes and missing settings", async () => {
    for (const [type, dto] of [
      [
        EmailTestDto,
        { language: "ar", providerVersion: 1, policyVersion: 0, to: "other@example.test" }
      ],
      [SmtpProviderDto, { settings }],
      [SmtpProviderDto, { version: 1 }]
    ] as const) {
      await expect(
        strictValidationPipe(type).transform({ password: "example", ...dto }, { type: "body" })
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });
  it("sends a test only to the reverified staff address", async () => {
    const service = { test: vi.fn() };
    const ctrl = new EmailController(
      service as never,
      { stepUp: async () => ({ email: "mine@example.test" }) } as never,
      {} as never
    );
    await ctrl.test({ staff: { id: actor } } as never, {
      password: "example",
      language: "ar",
      providerVersion: 2,
      policyVersion: 3
    });
    expect(service.test).toHaveBeenCalledWith(actor, "mine@example.test", "ar", 2, 3);
  });
});
