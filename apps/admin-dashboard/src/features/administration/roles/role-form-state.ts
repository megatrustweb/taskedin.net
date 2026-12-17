import {
  createRoleInputSchema,
  expandPermissionSelection,
  permissionCatalogue,
  updateRoleInputSchema,
  type CreateRoleInput,
  type PermissionKey,
  type UpdateRoleInput
} from "@taskedin/shared-types-validation";

export interface RoleFormValues {
  nameAr: string;
  nameEn: string;
  description: string;
  sourceRoleId: string;
  permissionKeys: PermissionKey[];
}

export function createRoleFormValues(
  role: {
    nameAr: string;
    nameEn: string;
    description: string | null;
    permissionKeys: PermissionKey[];
  } | null
): RoleFormValues {
  return {
    nameAr: role?.nameAr ?? "",
    nameEn: role?.nameEn ?? "",
    description: role?.description ?? "",
    sourceRoleId: "",
    permissionKeys: role?.permissionKeys ?? []
  };
}

export function toggleRolePermission(
  current: readonly PermissionKey[],
  key: PermissionKey,
  checked: boolean
): PermissionKey[] {
  if (checked) return expandPermissionSelection([...current, key]);
  const removed = new Set<PermissionKey>([key]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const permission of permissionCatalogue) {
      if (
        !removed.has(permission.key) &&
        permission.dependencies.some((dependency) => removed.has(dependency))
      ) {
        removed.add(permission.key);
        changed = true;
      }
    }
  }
  return permissionCatalogue
    .filter(({ key: candidate }) => current.includes(candidate) && !removed.has(candidate))
    .map(({ key: candidate }) => candidate);
}

export function permissionRemovalImpact(
  current: readonly PermissionKey[],
  key: PermissionKey
): { next: PermissionKey[]; removed: PermissionKey[] } {
  const next = toggleRolePermission(current, key, false);
  return { next, removed: removedRolePermissions(current, next) };
}

export function removedRolePermissions(
  previous: readonly PermissionKey[],
  next: readonly PermissionKey[]
): PermissionKey[] {
  const selected = new Set(next);
  return previous.filter((key) => !selected.has(key));
}

export function buildRoleMutation(
  values: RoleFormValues,
  role: { version: number } | null
): CreateRoleInput | UpdateRoleInput {
  const common = {
    nameAr: values.nameAr,
    nameEn: values.nameEn,
    description: values.description.trim() || null,
    permissionKeys: values.permissionKeys
  };
  if (role) return updateRoleInputSchema.parse({ ...common, expectedVersion: role.version });
  return createRoleInputSchema.parse({
    ...common,
    ...(values.sourceRoleId ? { sourceRoleId: values.sourceRoleId } : {})
  });
}
