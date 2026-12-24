import { z } from "zod";
import { odooErrorCodes } from "./odoo.ts";
import {
  permissionCatalogue,
  permissionModules,
  permissionKeySchema,
  permissionSelectionSchema
} from "./admin-permissions.ts";

const normalizedText = (minimum: number, maximum: number) =>
  z
    .string()
    .transform((value) => value.trim().replace(/\s+/gu, " "))
    .pipe(z.string().min(minimum).max(maximum));
const idSchema = z.string().uuid();
const timestampSchema = z.string().datetime();
const versionSchema = z.number().int().positive();

const permissionModuleKeySchema = z.enum(permissionModules.map(({ key }) => key));
const permissionActionSchema = z.enum([
  "view",
  "manage",
  "publish",
  "export",
  "retry",
  "configure"
]);
const adminPermissionCatalogueEntrySchema = z
  .object({
    key: permissionKeySchema,
    module: permissionModuleKeySchema,
    action: permissionActionSchema,
    labelKey: z.string().trim().min(1).max(180),
    descriptionKey: z.string().trim().min(1).max(180),
    dependencies: z.array(permissionKeySchema),
    order: z.number().int().nonnegative()
  })
  .strict();

export const adminPermissionCatalogueSchema = z
  .object({
    modules: z.array(
      z
        .object({
          key: permissionModuleKeySchema,
          labelKey: z.string().trim().min(1).max(180),
          order: z.number().int().nonnegative(),
          permissions: z.array(adminPermissionCatalogueEntrySchema)
        })
        .strict()
    ),
    integrity: z
      .object({
        status: z.enum(["OK", "UNCLASSIFIED_LEGACY_PERMISSIONS"]),
        unknownPermissionKeys: z.array(z.string().trim().min(1).max(160))
      })
      .strict()
  })
  .strict();

export const administrationErrorCodeSchema = z.enum([
  "ROLE_NOT_FOUND",
  "ROLE_SYSTEM_PROTECTED",
  "ROLE_SUPER_ADMIN_PERMISSIONS_LOCKED",
  "ROLE_IN_USE_REPLACEMENT_REQUIRED",
  "ROLE_REPLACEMENT_INVALID",
  "ROLE_VERSION_CONFLICT",
  "ROLE_NAME_CONFLICT",
  "PERMISSION_UNKNOWN",
  "PERMISSION_DEPENDENCY_INVALID",
  "STAFF_NOT_FOUND",
  "STAFF_SELF_STATUS_FORBIDDEN",
  "STAFF_ARCHIVED",
  "STAFF_VERSION_CONFLICT",
  "STAFF_EMAIL_CONFLICT",
  "STAFF_CREDENTIAL_SETUP_REQUIRED",
  "LAST_ACTIVE_SUPER_ADMIN",
  "INVALID_STAFF_TRANSITION",
  "CURRENT_PASSWORD_INVALID",
  "PASSWORD_REUSE_FORBIDDEN",
  "AUDIT_LOG_NOT_FOUND"
]);

export const adminRoleSchema = z
  .object({
    id: idSchema,
    key: z.string().trim().min(1).max(160),
    nameAr: normalizedText(2, 120),
    nameEn: normalizedText(2, 120),
    description: normalizedText(1, 500).nullable(),
    isSystem: z.boolean(),
    version: versionSchema,
    permissionKeys: permissionSelectionSchema,
    assignedStaffCount: z.number().int().nonnegative(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema
  })
  .strict();

export const adminRoleSummarySchema = z
  .object({
    id: idSchema,
    key: z.string().trim().min(1).max(160),
    nameAr: normalizedText(2, 120),
    nameEn: normalizedText(2, 120),
    isSystem: z.boolean()
  })
  .strict();

export const createRoleInputSchema = z
  .object({
    nameAr: normalizedText(2, 120),
    nameEn: normalizedText(2, 120),
    description: normalizedText(1, 500).nullable().optional(),
    sourceRoleId: idSchema.optional(),
    permissionKeys: permissionSelectionSchema
  })
  .strict();

export const updateRoleInputSchema = createRoleInputSchema
  .omit({ sourceRoleId: true })
  .extend({ expectedVersion: versionSchema })
  .strict();

export const deleteRoleInputSchema = z
  .object({ expectedVersion: versionSchema, replacementRoleId: idSchema.optional() })
  .strict();

export const adminRoleDeletePreviewSchema = z
  .object({
    id: idSchema,
    key: z.string().trim().min(1).max(160),
    isSystem: z.boolean(),
    version: versionSchema,
    assignedStaffCount: z.number().int().nonnegative(),
    staff: z.array(
      z
        .object({
          id: idSchema,
          displayName: normalizedText(1, 120),
          status: z.enum(["ACTIVE", "DISABLED", "ARCHIVED"])
        })
        .strict()
    )
  })
  .strict();

export const adminRoleDeleteResultSchema = z
  .object({
    id: idSchema,
    assignedStaffCount: z.number().int().nonnegative(),
    replacementRoleId: idSchema.nullable()
  })
  .strict();

export const staffStatusSchema = z.enum(["ACTIVE", "DISABLED", "ARCHIVED"]);

export const adminStaffSchema = z
  .object({
    id: idSchema,
    email: z.string().email().max(254),
    displayName: normalizedText(2, 120),
    status: staffStatusSchema,
    setupPending: z.boolean().optional(),
    role: adminRoleSummarySchema,
    version: versionSchema,
    lastLoginAt: timestampSchema.nullable(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema
  })
  .strict();

export const createStaffInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.string().email().max(254)),
    displayName: normalizedText(2, 120),
    roleId: idSchema,
    temporaryPassword: z.string().min(12).max(256).optional()
  })
  .strict();

export const updateStaffInputSchema = createStaffInputSchema
  .omit({ temporaryPassword: true })
  .extend({ expectedVersion: versionSchema })
  .strict();

export const staffStatusMutationInputSchema = z.object({ expectedVersion: versionSchema }).strict();

export const updateProfileInputSchema = z
  .object({ displayName: normalizedText(2, 120), expectedVersion: versionSchema })
  .strict();

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(12).max(256)
  })
  .strict();

const auditActorSchema = z.object({ id: idSchema, displayName: normalizedText(1, 120) }).strict();

export const auditEntityTypes = [
  "StaffUser",
  "Role",
  "Page",
  "Template",
  "BlockDefinition",
  "PopupCampaign",
  "PopupLeadSubmission",
  "Feature",
  "FeatureCategory",
  "BlogPost",
  "BlogCategory",
  "BlogTag",
  "FAQItem",
  "FAQCategory",
  "OnboardingVideo",
  "OnboardingCategory",
  "PricingPlan",
  "PricingModule",
  "PricingComparisonRow",
  "FormSubmission",
  "RequestType",
  "MediaFile",
  "MediaFolder",
  "NavigationItem",
  "FooterSection",
  "SiteSettings",
  "BrandingSettings",
  "ExternalLink",
  "OdooSyncLog",
  "OdooSettings",
  "IntegrationProfile"
] as const;

export type AuditEntityType = (typeof auditEntityTypes)[number];

export const adminAuditSummarySchema = z
  .object({
    id: idSchema,
    action: z.string().trim().min(1).max(120),
    entityType: z.string().trim().min(1).max(120),
    entityId: z.string().trim().min(1).max(160),
    actor: auditActorSchema.nullable(),
    createdAt: timestampSchema
  })
  .strict();

export const adminAuditMetadataSchema = z
  .object({
    expectedVersion: versionSchema.optional(),
    finalVersion: versionSchema.optional(),
    changedFields: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    addedPermissionKeys: z.array(permissionKeySchema).max(permissionCatalogue.length).optional(),
    removedPermissionKeys: z.array(permissionKeySchema).max(permissionCatalogue.length).optional(),
    previousRoleId: idSchema.optional(),
    nextRoleId: idSchema.optional(),
    fromStatus: staffStatusSchema.optional(),
    toStatus: z.union([staffStatusSchema, z.enum(["SUCCESS", "FAILED", "RETRYING"])]).optional(),
    needsReview: z.boolean().optional(),
    errorCode: z.enum(odooErrorCodes).optional(),
    affectedCount: z.number().int().nonnegative().optional()
  })
  .strict();

export const adminAuditDetailSchema = adminAuditSummarySchema
  .extend({ metadata: adminAuditMetadataSchema })
  .strict();

export function paginatedResponseSchema<T extends z.ZodType>(itemSchema: T) {
  return z
    .object({
      items: z.array(itemSchema),
      page: z.number().int().positive(),
      pageSize: z.number().int().positive().max(100),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative()
    })
    .strict();
}

export type AdministrationErrorCode = z.infer<typeof administrationErrorCodeSchema>;
export type AdminRole = z.infer<typeof adminRoleSchema>;
export type AdminPermissionCatalogue = z.infer<typeof adminPermissionCatalogueSchema>;
export type AdminRoleDeletePreview = z.infer<typeof adminRoleDeletePreviewSchema>;
export type AdminRoleDeleteResult = z.infer<typeof adminRoleDeleteResultSchema>;
export type AdminRoleSummary = z.infer<typeof adminRoleSummarySchema>;
export type AdminStaff = z.infer<typeof adminStaffSchema>;
export type StaffStatus = z.infer<typeof staffStatusSchema>;
export type AdminAuditSummary = z.infer<typeof adminAuditSummarySchema>;
export type AdminAuditDetail = z.infer<typeof adminAuditDetailSchema>;
export type CreateRoleInput = z.infer<typeof createRoleInputSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleInputSchema>;
export type CreateStaffInput = z.infer<typeof createStaffInputSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffInputSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
export type PaginatedResponse<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
