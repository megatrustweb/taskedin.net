import { z } from "zod";

export const roleSummarySchema = z.object({
  id: z.string().trim().min(1).optional(),
  key: z.string().trim().min(1),
  nameAr: z.string().trim().min(1).optional(),
  nameEn: z.string().trim().min(1).optional()
});

export const authenticatedStaffSchema = z.object({
  id: z.string().trim().min(1),
  email: z.string().trim().min(1),
  displayName: z.string().trim().min(1),
  status: z.string().trim().min(1),
  lastLoginAt: z.string().datetime().nullable().optional(),
  role: roleSummarySchema.nullable(),
  roles: z.array(roleSummarySchema),
  permissions: z.array(z.string().trim().min(1)),
  version: z.number().int().positive()
});

export const loginResponseSchema = z.object({
  sessionExpiresAt: z.string().datetime(),
  staff: authenticatedStaffSchema
});

export type RoleSummary = z.infer<typeof roleSummarySchema>;
export type AuthenticatedStaff = z.infer<typeof authenticatedStaffSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;

interface StaffIdentityLike {
  displayName?: unknown;
  email?: unknown;
}

function readNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function fallbackNameFromEmail(email: unknown) {
  const localPart = readNonEmptyString(email)?.split("@")[0];
  if (!localPart) return "Taskedin User";

  const words = localPart
    .split(/[._-]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return words.length
    ? words.map((word) => `${word[0]?.toUpperCase() ?? ""}${word.slice(1)}`).join(" ")
    : "Taskedin User";
}

export function resolveStaffDisplayName(staff: StaffIdentityLike) {
  return readNonEmptyString(staff.displayName) ?? fallbackNameFromEmail(staff.email);
}

export function getStaffInitials(staff: StaffIdentityLike) {
  return (
    resolveStaffDisplayName(staff)
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "TU"
  );
}

function normalizeRoles(value: unknown): RoleSummary[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((role) => {
    if (typeof role === "string") {
      const key = readNonEmptyString(role);
      return key ? [{ key }] : [];
    }
    if (typeof role !== "object" || role === null) return [];

    const record = role as Record<string, unknown>;
    const key = readNonEmptyString(record.key);
    if (!key) return [];

    const nameAr = readNonEmptyString(record.nameAr) ?? undefined;
    const nameEn = readNonEmptyString(record.nameEn) ?? undefined;
    const id = readNonEmptyString(record.id) ?? undefined;
    return [
      { ...(id ? { id } : {}), key, ...(nameAr ? { nameAr } : {}), ...(nameEn ? { nameEn } : {}) }
    ];
  });
}

function normalizePermissions(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.map(readNonEmptyString).filter((item): item is string => Boolean(item)))
  ];
}

export function normalizeAuthenticatedStaff(value: unknown): AuthenticatedStaff {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid authenticated staff response.");
  }

  const record = value as Record<string, unknown>;
  const id = readNonEmptyString(record.id);
  const email = readNonEmptyString(record.email);
  if (!id || !email) {
    throw new Error("Invalid authenticated staff response.");
  }

  const lastLoginAt = readNonEmptyString(record.lastLoginAt);
  const legacyRoles = normalizeRoles(record.roles);
  const role =
    normalizeRoles(record.role === null ? [] : [record.role])[0] ?? legacyRoles[0] ?? null;
  const version =
    typeof record.version === "number" && Number.isInteger(record.version) && record.version > 0
      ? record.version
      : 1;
  return authenticatedStaffSchema.parse({
    id,
    email,
    displayName: resolveStaffDisplayName(record),
    status: readNonEmptyString(record.status) ?? "ACTIVE",
    lastLoginAt,
    role,
    roles: role ? [role] : [],
    permissions: normalizePermissions(record.permissions),
    version
  });
}

export function normalizeLoginResponse(value: unknown): LoginResponse {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid login response.");
  }

  const record = value as Record<string, unknown>;
  const sessionExpiresAt = readNonEmptyString(record.sessionExpiresAt);
  if (!sessionExpiresAt) {
    throw new Error("Invalid login response.");
  }

  return loginResponseSchema.parse({
    sessionExpiresAt,
    staff: normalizeAuthenticatedStaff(record.staff)
  });
}
