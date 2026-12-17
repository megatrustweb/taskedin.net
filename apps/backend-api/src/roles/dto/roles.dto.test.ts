import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";
import { CreateRoleDto, DeleteRoleDto, ListRolesQueryDto, UpdateRoleDto } from "./roles.dto.js";

async function errorsFor<T extends object>(type: new () => T, value: object) {
  return validate(plainToInstance(type, value), {
    forbidNonWhitelisted: true,
    whitelist: true
  });
}

describe("role DTOs", () => {
  it("normalizes repeated whitespace without collapsing bilingual fields", async () => {
    const dto = plainToInstance(CreateRoleDto, {
      nameAr: "  مدير   المحتوى  ",
      nameEn: "  Content   Manager  ",
      description: "  Reviews   publishing  ",
      permissionKeys: ["pages.read"]
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto).toMatchObject({
      nameAr: "مدير المحتوى",
      nameEn: "Content Manager",
      description: "Reviews publishing"
    });
  });

  it("rejects duplicate or non-array permission selections before domain validation", async () => {
    await expect(
      errorsFor(CreateRoleDto, {
        nameAr: "مدير المحتوى",
        nameEn: "Content Manager",
        permissionKeys: ["pages.read", "pages.read"]
      })
    ).resolves.not.toHaveLength(0);
  });

  it("requires positive optimistic versions for updates and deletes", async () => {
    const updateErrors = await errorsFor(UpdateRoleDto, {
      nameAr: "مدير المحتوى",
      nameEn: "Content Manager",
      permissionKeys: ["pages.read"],
      expectedVersion: 0
    });
    const deleteErrors = await errorsFor(DeleteRoleDto, { expectedVersion: 0 });

    expect(updateErrors).not.toHaveLength(0);
    expect(deleteErrors).not.toHaveLength(0);
  });

  it("bounds pagination and accepts catalogue module filters", async () => {
    const query = plainToInstance(ListRolesQueryDto, {
      search: "  Editor  ",
      module: "administration",
      page: "2",
      pageSize: "50"
    });

    expect(await validate(query)).toEqual([]);
    expect(query).toMatchObject({ search: "Editor", page: 2, pageSize: 50 });
    await expect(
      errorsFor(ListRolesQueryDto, { page: 1, pageSize: 101 })
    ).resolves.not.toHaveLength(0);
  });
});
