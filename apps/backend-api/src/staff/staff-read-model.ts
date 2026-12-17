import type { Prisma } from "@taskedin/database/client";

export const staffReadSelect = {
  id: true,
  email: true,
  displayName: true,
  status: true,
  roleId: true,
  role: { select: { id: true, key: true, nameAr: true, nameEn: true, isSystem: true } },
  version: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.StaffUserSelect;

export type StaffReadRow = Prisma.StaffUserGetPayload<{ select: typeof staffReadSelect }>;

export function toAdminStaff(staff: StaffReadRow) {
  return {
    id: staff.id,
    email: staff.email,
    displayName: staff.displayName,
    status: staff.status,
    role: staff.role,
    version: staff.version,
    lastLoginAt: staff.lastLoginAt?.toISOString() ?? null,
    createdAt: staff.createdAt.toISOString(),
    updatedAt: staff.updatedAt.toISOString()
  };
}
