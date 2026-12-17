import { ConflictException } from "@nestjs/common";
import type { StaffStatus } from "@taskedin/database/client";

export function normalizeStaffEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizeStaffName(name: string) {
  return name.trim().replace(/\s+/gu, " ");
}

export function assertStaffVersion(id: string, expectedVersion: number, actualVersion: number) {
  if (expectedVersion === actualVersion) return;
  throw new ConflictException({
    code: "STAFF_VERSION_CONFLICT",
    message: "This staff account changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}

export function assertStaffTransition(from: StaffStatus, to: StaffStatus) {
  const allowed: Record<StaffStatus, readonly StaffStatus[]> = {
    ACTIVE: ["DISABLED", "ARCHIVED"],
    DISABLED: ["ACTIVE", "ARCHIVED"],
    ARCHIVED: ["DISABLED"]
  };
  if (allowed[from].includes(to)) return;
  throw new ConflictException({
    code: "INVALID_STAFF_TRANSITION",
    message: `Staff status cannot change from ${from} to ${to}.`
  });
}

export type StaffLifecycleAction = "enable" | "disable" | "archive" | "restore";

export function inferStaffLifecycleAction(
  from: StaffStatus,
  to: StaffStatus
): StaffLifecycleAction {
  if (to === "ARCHIVED") return "archive";
  if (from === "ARCHIVED") return "restore";
  return to === "ACTIVE" ? "enable" : "disable";
}

export function staffStatusAuditAction(from: StaffStatus, to: StaffStatus) {
  if (to === "ARCHIVED") return "staff.archive";
  if (from === "ARCHIVED") return "staff.restore";
  return to === "ACTIVE" ? "staff.enable" : "staff.disable";
}

export function assertStaffLifecycleAction(
  from: StaffStatus,
  to: StaffStatus,
  action: StaffLifecycleAction
) {
  const expected: Record<StaffLifecycleAction, readonly [StaffStatus, StaffStatus][]> = {
    enable: [["DISABLED", "ACTIVE"]],
    disable: [["ACTIVE", "DISABLED"]],
    archive: [
      ["ACTIVE", "ARCHIVED"],
      ["DISABLED", "ARCHIVED"]
    ],
    restore: [["ARCHIVED", "DISABLED"]]
  };
  if (
    expected[action].some(([allowedFrom, allowedTo]) => from === allowedFrom && to === allowedTo)
  ) {
    return;
  }
  throw new ConflictException({
    code: "INVALID_STAFF_TRANSITION",
    message: `The ${action} action is not available for ${from} staff.`
  });
}

export function assertStaffEditable(status: StaffStatus) {
  if (status !== "ARCHIVED") return;
  throw new ConflictException({
    code: "STAFF_ARCHIVED",
    message: "Restore this archived account before editing it."
  });
}

export function assertNotSelfStatusChange(
  targetId: string,
  actorId: string | undefined,
  next: StaffStatus
) {
  if (targetId !== actorId || !["DISABLED", "ARCHIVED"].includes(next)) return;
  throw new ConflictException({
    code: "STAFF_SELF_STATUS_FORBIDDEN",
    message: "You cannot disable or archive your own account."
  });
}
