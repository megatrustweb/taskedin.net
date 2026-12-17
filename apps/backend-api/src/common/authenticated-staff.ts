import { isPermissionKey, type AuthenticatedStaff } from "@taskedin/shared-types-validation";

interface StaffAuthSource {
  id: string;
  email: string;
  displayName: string;
  status: string;
  lastLoginAt: Date | null;
  version: number;
  role: {
    id: string;
    key: string;
    nameAr: string;
    nameEn: string;
    permissions: Array<{ permission: { key: string } }>;
  };
}

export function toAuthenticatedStaff(staff: StaffAuthSource): AuthenticatedStaff {
  const role = {
    id: staff.role.id,
    key: staff.role.key,
    nameAr: staff.role.nameAr,
    nameEn: staff.role.nameEn
  };

  return {
    id: staff.id,
    email: staff.email,
    displayName: staff.displayName,
    status: staff.status,
    lastLoginAt: staff.lastLoginAt?.toISOString() ?? null,
    role,
    roles: [role],
    permissions: [
      ...new Set(
        staff.role.permissions.map(({ permission }) => permission.key).filter(isPermissionKey)
      )
    ],
    version: staff.version
  };
}
