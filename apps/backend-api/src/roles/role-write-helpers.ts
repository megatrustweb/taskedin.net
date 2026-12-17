import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@taskedin/database/client";
import type { UpdateRoleDto } from "./dto/roles.dto.js";
import { buildCustomRoleKey, normalizeRoleText } from "./role-policy.js";

type RoleDb = Prisma.TransactionClient | PrismaClient;

export function normalizeNames(dto: { nameAr: string; nameEn: string }) {
  return { nameAr: normalizeRoleText(dto.nameAr), nameEn: normalizeRoleText(dto.nameEn) };
}

export function normalizeDescription(value?: string | null) {
  return value == null ? null : normalizeRoleText(value);
}

export async function assertNamesAvailable(
  db: RoleDb,
  nameAr: string,
  nameEn: string,
  excludeId?: string
) {
  const conflict = await db.role.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      OR: [{ nameAr }, { nameEn: { equals: nameEn, mode: "insensitive" } }]
    },
    select: { id: true }
  });
  if (conflict) throw roleNameConflict();
}

export async function resolvePermissions(db: RoleDb, keys: readonly string[]) {
  const permissions = await db.permission.findMany({ where: { key: { in: [...keys] } } });
  if (permissions.length !== keys.length) {
    throw new BadRequestException({
      code: "PERMISSION_UNKNOWN",
      message: "One or more permissions are unavailable."
    });
  }
  return permissions;
}

export async function generateAvailableRoleKey(db: RoleDb, nameEn: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const key = buildCustomRoleKey(nameEn);
    const existing = await db.role.findUnique({ where: { key }, select: { id: true } });
    if (!existing) return key;
  }
  throw new ConflictException({
    code: "ROLE_NAME_CONFLICT",
    message: "A collision-free role key could not be generated. Try again."
  });
}

export async function resolveReplacement(
  db: Prisma.TransactionClient,
  id: string,
  assignedCount: number,
  replacementRoleId?: string
) {
  if (assignedCount > 0 && !replacementRoleId) {
    throw new ConflictException({
      code: "ROLE_IN_USE_REPLACEMENT_REQUIRED",
      message: "Choose a replacement role before deleting an assigned role.",
      assignedStaffCount: assignedCount
    });
  }
  if (!replacementRoleId) return null;
  if (replacementRoleId === id) throw invalidReplacement();
  const replacement = await db.role.findUnique({
    where: { id: replacementRoleId },
    include: { permissions: { include: { permission: true } } }
  });
  if (!replacement) throw invalidReplacement();
  return replacement;
}

export function roleResult(
  role: {
    id: string;
    key: string;
    nameAr: string;
    nameEn: string;
    description: string | null;
    isSystem: boolean;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  },
  permissionKeys: readonly string[],
  assignedStaffCount: number
) {
  return {
    ...role,
    permissionKeys: [...permissionKeys],
    assignedStaffCount,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString()
  };
}

export function changedFields(
  current: { nameAr: string; nameEn: string; description: string | null },
  dto: UpdateRoleDto
) {
  return (["nameAr", "nameEn", "description"] as const).filter(
    (field) =>
      current[field] !==
      (field === "description" ? normalizeDescription(dto[field]) : normalizeRoleText(dto[field]))
  );
}

export async function lockRoleRows(transaction: Prisma.TransactionClient, ids: string[]) {
  if (!ids.length) return;
  await transaction.$queryRaw(
    Prisma.sql`SELECT "id" FROM "Role" WHERE "id" IN (${Prisma.join(ids)}) FOR UPDATE`
  );
}

export async function lockAssignedStaffRows(transaction: Prisma.TransactionClient, roleId: string) {
  await transaction.$queryRaw(
    Prisma.sql`SELECT "id" FROM "StaffUser" WHERE "roleId" = ${roleId} FOR UPDATE`
  );
}

export function roleNotFound() {
  return new NotFoundException({ code: "ROLE_NOT_FOUND", message: "Role not found." });
}

export function roleNameConflict() {
  return new ConflictException({
    code: "ROLE_NAME_CONFLICT",
    message: "A role name is already in use."
  });
}

export function roleVersionConflict(id: string, expectedVersion: number) {
  return new ConflictException({
    code: "ROLE_VERSION_CONFLICT",
    message: "This role changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}

export async function withNameConflict<Result>(operation: () => Promise<Result>) {
  try {
    return await operation();
  } catch (error) {
    if (isUniqueConstraintError(error)) throw roleNameConflict();
    throw error;
  }
}

function invalidReplacement() {
  return new BadRequestException({
    code: "ROLE_REPLACEMENT_INVALID",
    message: "Choose a different existing replacement role."
  });
}

function isUniqueConstraintError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
