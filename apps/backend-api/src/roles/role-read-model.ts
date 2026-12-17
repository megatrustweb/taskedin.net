import type { Prisma } from "@taskedin/database/client";
import {
  permissionCatalogue,
  permissionModules,
  type PermissionModuleKey
} from "@taskedin/shared-types-validation";

export const roleReadInclude = {
  permissions: {
    where: { permission: { key: { in: permissionCatalogue.map(({ key }) => key) } } },
    include: { permission: { select: { key: true } } }
  },
  _count: { select: { staff: true } }
} satisfies Prisma.RoleInclude;

export type RoleReadRow = Prisma.RoleGetPayload<{ include: typeof roleReadInclude }>;

export function toAdminRole(role: RoleReadRow) {
  return {
    id: role.id,
    key: role.key,
    nameAr: role.nameAr,
    nameEn: role.nameEn,
    description: role.description,
    isSystem: role.isSystem,
    version: role.version,
    permissionKeys: role.permissions.map(({ permission }) => permission.key),
    assignedStaffCount: role._count.staff,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString()
  };
}

export function permissionKeysForModule(module: PermissionModuleKey) {
  return permissionCatalogue
    .filter((permission) => permission.module === module)
    .map(({ key }) => key);
}

export function buildPermissionCatalogue(databaseKeys: readonly string[]) {
  const activeKeys = new Set<string>(permissionCatalogue.map(({ key }) => key));
  const unknownPermissionKeys = databaseKeys.filter((key) => !activeKeys.has(key)).sort();
  return {
    modules: permissionModules.map((module) => ({
      ...module,
      permissions: permissionCatalogue.filter((permission) => permission.module === module.key)
    })),
    integrity: {
      status: unknownPermissionKeys.length ? "UNCLASSIFIED_LEGACY_PERMISSIONS" : "OK",
      unknownPermissionKeys
    }
  };
}
