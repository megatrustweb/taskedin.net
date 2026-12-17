import { expect, it, vi } from "vitest";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import type { AuthenticatedStaff } from "../common/decorators/current-staff.decorator.js";
import { FormsController } from "./forms.controller.js";
import type { FormsService } from "./forms.service.js";

it("gates export separately and excludes quotes from service-only exports", () => {
  const exportSubmissionsCsv = vi.fn();
  const controller = new FormsController({ exportSubmissionsCsv } as unknown as FormsService);
  expect(Reflect.getMetadata(PERMISSIONS_KEY, controller.exportSubmissions)).toEqual([
    "forms.read",
    "forms.export"
  ]);
  controller.exportSubmissions({
    permissions: ["forms.read", "forms.export"]
  } as AuthenticatedStaff);
  expect(exportSubmissionsCsv).toHaveBeenLastCalledWith(false);
  controller.exportSubmissions({
    permissions: ["forms.read", "forms.export", "quotes.read"]
  } as AuthenticatedStaff);
  expect(exportSubmissionsCsv).toHaveBeenLastCalledWith(true);
});
