import type { AuthenticatedStaff } from "./types";

export interface SidebarItemAccess {
  permissions?: readonly string[];
  allPermissions?: readonly string[];
  roles?: readonly string[];
  disabled?: boolean;
}

export function hasPermission(
  staff: Pick<AuthenticatedStaff, "permissions"> | null,
  permissionKey: string
) {
  return Boolean(staff?.permissions.includes(permissionKey));
}

export function hasAnyPermission(
  staff: Pick<AuthenticatedStaff, "permissions"> | null,
  permissionKeys: readonly string[]
) {
  if (permissionKeys.length === 0) {
    return true;
  }
  return Boolean(staff?.permissions.some((permission) => permissionKeys.includes(permission)));
}

export function hasRole(staff: Pick<AuthenticatedStaff, "roles"> | null, roleKey: string) {
  return Boolean(staff?.roles.some((role) => role.key === roleKey));
}

export function canAccessSidebarItem(staff: AuthenticatedStaff | null, item: SidebarItemAccess) {
  if (item.disabled) {
    return false;
  }
  const roleAllowed = item.roles ? item.roles.some((role) => hasRole(staff, role)) : true;
  const permissionAllowed = item.permissions ? hasAnyPermission(staff, item.permissions) : true;
  return (
    roleAllowed &&
    permissionAllowed &&
    (item.allPermissions?.every((key) => hasPermission(staff, key)) ?? true)
  );
}
