import { randomUUID } from "node:crypto";
import { BadRequestException, ConflictException } from "@nestjs/common";
import {
  findMissingPermissionDependencies,
  isPermissionKey,
  permissionCatalogue,
  type PermissionKey
} from "@taskedin/shared-types-validation";

export function normalizeRoleText(value: string): string {
  return value.trim().replace(/\s+/gu, " ");
}

export function buildCustomRoleKey(nameEn: string): string {
  const slug = normalizeRoleText(nameEn)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  return `${slug || "custom_role"}_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

export function assertPermissionSelection(
  keys: readonly string[]
): asserts keys is PermissionKey[] {
  const unknown = keys.filter((key) => !isPermissionKey(key));
  if (unknown.length > 0) {
    throw new BadRequestException({
      code: "PERMISSION_UNKNOWN",
      message: "One or more permissions are not in the active catalogue.",
      permissionKeys: unknown
    });
  }
  const issues = findMissingPermissionDependencies(keys);
  if (issues.length > 0) {
    throw new BadRequestException({
      code: "PERMISSION_DEPENDENCY_INVALID",
      message: "The permission selection is missing required permissions.",
      issues
    });
  }
}

export function assertRolePermissionMutation(roleKey: string, keys: readonly string[]): void {
  assertPermissionSelection(keys);
  if (roleKey !== "super_admin") return;
  const expected = permissionCatalogue.map(({ key }) => key);
  if (keys.length === expected.length && expected.every((key) => keys.includes(key))) return;
  throw new ConflictException({
    code: "ROLE_SUPER_ADMIN_PERMISSIONS_LOCKED",
    message: "Super Admin permissions are locked to the active catalogue."
  });
}

export function assertExpectedRoleVersion(
  entityId: string,
  expectedVersion: number,
  actualVersion: number
): void {
  if (expectedVersion === actualVersion) return;
  throw new ConflictException({
    code: "ROLE_VERSION_CONFLICT",
    message: "This role changed after it was opened. Refresh and try again.",
    entityId,
    expectedVersion
  });
}
