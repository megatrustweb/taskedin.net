import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";
import {
  CreateStaffDto,
  ListStaffQueryDto,
  StaffStatusMutationDto,
  UpdateStaffDto
} from "./staff.dto.js";

describe("staff DTOs", () => {
  it("normalizes email and display name and accepts exactly one role id", async () => {
    const dto = plainToInstance(CreateStaffDto, {
      email: "  Editor@Example.TEST ",
      displayName: "  Content   Editor ",
      roleId: "11111111-1111-4111-8111-111111111111",
      temporaryPassword: "valid-password"
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.email).toBe("editor@example.test");
    expect(dto.displayName).toBe("Content Editor");
    expect(dto).not.toHaveProperty("roleKeys");
  });

  it("requires optimistic versions for edits and lifecycle actions", async () => {
    const update = plainToInstance(UpdateStaffDto, {
      email: "editor@example.test",
      displayName: "Editor",
      roleId: "11111111-1111-4111-8111-111111111111",
      expectedVersion: 0
    });
    expect(await validate(update)).not.toHaveLength(0);
    expect(
      await validate(plainToInstance(StaffStatusMutationDto, { expectedVersion: 0 }))
    ).not.toHaveLength(0);
  });

  it("bounds list filters and pagination", async () => {
    const query = plainToInstance(ListStaffQueryDto, {
      status: "ARCHIVED",
      page: "2",
      pageSize: "50"
    });
    expect(await validate(query)).toEqual([]);
    expect(query).toMatchObject({ status: "ARCHIVED", page: 2, pageSize: 50 });
    expect(
      await validate(plainToInstance(ListStaffQueryDto, { page: 1, pageSize: 101 }))
    ).not.toHaveLength(0);
  });
});
