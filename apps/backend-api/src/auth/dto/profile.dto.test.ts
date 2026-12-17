import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";
import { ChangePasswordDto, UpdateProfileDto } from "./auth.dto.js";

describe("profile DTOs", () => {
  it("normalizes the profile name and requires a positive version", async () => {
    const dto = plainToInstance(UpdateProfileDto, {
      displayName: "  Admin   User ",
      expectedVersion: 2
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.displayName).toBe("Admin User");
    expect(
      await validate(
        plainToInstance(UpdateProfileDto, { displayName: "Admin", expectedVersion: 0 })
      )
    ).not.toHaveLength(0);
  });

  it("requires current password and a 12-character new password", async () => {
    expect(
      await validate(
        plainToInstance(ChangePasswordDto, { currentPassword: "", newPassword: "short" })
      )
    ).not.toHaveLength(0);
  });
});
