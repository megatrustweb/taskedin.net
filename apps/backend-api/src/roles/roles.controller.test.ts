import { describe, expect, it, vi } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import type { CreateRoleDto } from "./dto/roles.dto.js";
import { RolesController } from "./roles.controller.js";
import type { RolesService } from "./roles.service.js";

function permissions(method: keyof RolesController) {
  return Reflect.getMetadata(PERMISSIONS_KEY, RolesController.prototype[method]);
}

describe("RolesController", () => {
  it("separates read and mutation permissions on every route", () => {
    expect(permissions("list")).toEqual(["roles.read"]);
    expect(permissions("get")).toEqual(["roles.read"]);
    expect(permissions("catalog")).toEqual(["roles.read"]);
    expect(permissions("create")).toEqual(["roles.write"]);
    expect(permissions("update")).toEqual(["roles.write"]);
    expect(permissions("deletePreview")).toEqual(["roles.write"]);
    expect(permissions("remove")).toEqual(["roles.write"]);
  });

  it("passes the authenticated actor to role mutations", async () => {
    const service = {
      create: vi.fn().mockResolvedValue({ id: "role-1" })
    };
    const controller = new RolesController(service as unknown as RolesService);
    const dto: CreateRoleDto = {
      nameAr: "مدير المحتوى",
      nameEn: "Content Manager",
      permissionKeys: ["pages.read"]
    };

    await expect(controller.create(dto, { id: "actor-1" } as never)).resolves.toEqual({
      id: "role-1"
    });
    expect(service.create).toHaveBeenCalledWith(dto, "actor-1");
  });
});
