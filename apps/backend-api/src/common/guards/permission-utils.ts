export function hasRequiredPermissions(
  grantedPermissions: readonly string[],
  requiredPermissions: readonly string[]
): boolean {
  const granted = new Set(grantedPermissions);
  return requiredPermissions.every((permission) => granted.has(permission));
}
