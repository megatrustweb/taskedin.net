import "reflect-metadata";

import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { describe, expect, it, vi } from "vitest";

import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { AdminPopupLeadsController } from "./admin-popup-leads.controller.js";

function permissions(method: keyof AdminPopupLeadsController): string[] {
  return Reflect.getMetadata(PERMISSIONS_KEY, AdminPopupLeadsController.prototype[method]) ?? [];
}

describe("AdminPopupLeadsController", () => {
  it("uses body-only search plus protected detail and status routes", () => {
    expect(Reflect.getMetadata(PATH_METADATA, AdminPopupLeadsController)).toBe("forms/popup-leads");
    expect(Reflect.getMetadata(PATH_METADATA, AdminPopupLeadsController.prototype.search)).toBe(
      "search"
    );
    expect(Reflect.getMetadata(METHOD_METADATA, AdminPopupLeadsController.prototype.search)).toBe(
      RequestMethod.POST
    );
    expect(Reflect.getMetadata(METHOD_METADATA, AdminPopupLeadsController.prototype.get)).toBe(
      RequestMethod.GET
    );
    expect(
      Reflect.getMetadata(PATH_METADATA, AdminPopupLeadsController.prototype.updateStatus)
    ).toBe(":id/status");
    expect(
      Reflect.getMetadata(METHOD_METADATA, AdminPopupLeadsController.prototype.updateStatus)
    ).toBe(RequestMethod.PATCH);
    expect(permissions("search")).toEqual(["popup_leads.read"]);
    expect(permissions("get")).toEqual(["popup_leads.read"]);
    expect(permissions("updateStatus")).toEqual(["popup_leads.write"]);
  });

  it("delegates search, detail, and actor-aware status updates", async () => {
    const service = {
      search: vi.fn().mockResolvedValue({ items: [] }),
      get: vi.fn().mockResolvedValue({ id: "lead" }),
      updateStatus: vi.fn().mockResolvedValue({ status: "RESOLVED" })
    };
    const controller = new AdminPopupLeadsController(
      service as unknown as ConstructorParameters<typeof AdminPopupLeadsController>[0]
    );
    const query = { page: 1, pageSize: 20, sort: "createdAt", direction: "desc" } as const;
    const params = { id: "22222222-2222-4222-8222-222222222222" };
    const update = { status: "RESOLVED" as const, expectedVersion: 2 };

    await controller.search(query);
    await controller.get(params);
    await controller.updateStatus(params, update, { id: "staff-1" } as never);

    expect(service.search).toHaveBeenCalledWith(query);
    expect(service.get).toHaveBeenCalledWith(params.id);
    expect(service.updateStatus).toHaveBeenCalledWith(params.id, update, "staff-1");
  });
});
