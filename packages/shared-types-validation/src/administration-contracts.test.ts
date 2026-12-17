import { permissionCatalogue, permissionModules } from "./admin-permissions.ts";
import { describe, expect, it } from "vitest";
import {
  adminAuditDetailSchema,
  adminRoleSummarySchema,
  adminRoleSchema,
  adminPermissionCatalogueSchema,
  adminRoleDeletePreviewSchema,
  adminRoleDeleteResultSchema,
  adminStaffSchema,
  administrationErrorCodeSchema,
  auditEntityTypes,
  changePasswordInputSchema,
  createRoleInputSchema,
  createStaffInputSchema,
  paginatedResponseSchema,
  updateProfileInputSchema
} from "./administration-contracts.ts";

const role = {
  id: "4d4dd67b-8f16-4f1e-9f56-c01a35ace4e2",
  key: "content_reviewer-ab12cd",
  nameAr: "مراجع المحتوى",
  nameEn: "Content Reviewer",
  description: null,
  isSystem: false,
  version: 1,
  permissionKeys: ["pages.read"],
  assignedStaffCount: 0,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z"
} as const;

describe("Administration contracts", () => {
  it("accepts the complete active role matrix incl. the popup group", () => {
    const payload = {
      modules: permissionModules.map((module) => ({
        ...module,
        permissions: permissionCatalogue.filter((item) => item.module === module.key)
      })),
      integrity: { status: "OK", unknownPermissionKeys: [] }
    };
    expect(adminPermissionCatalogueSchema.parse(payload)).toEqual(payload);
  });
  it("publishes the developer-owned audit entity taxonomy used by filters", () => {
    expect(auditEntityTypes).toContain("Page");
    expect(auditEntityTypes).toContain("PopupCampaign");
    expect(auditEntityTypes).toContain("MediaFolder");
    expect(auditEntityTypes).not.toContain("CmsPage");
  });

  it("normalizes authored role values and validates dependency-complete permissions", () => {
    expect(
      createRoleInputSchema.parse({
        nameAr: "  مراجع   المحتوى ",
        nameEn: "  Content   Reviewer ",
        description: "  Reviews   managed content. ",
        permissionKeys: ["roles.read", "roles.write", "roles.read"]
      })
    ).toEqual({
      nameAr: "مراجع المحتوى",
      nameEn: "Content Reviewer",
      description: "Reviews managed content.",
      permissionKeys: ["roles.read", "roles.write"]
    });

    expect(
      createRoleInputSchema.safeParse({
        nameAr: "مراجع",
        nameEn: "Reviewer",
        permissionKeys: ["roles.write"]
      }).success
    ).toBe(false);
  });

  it("parses strict role and staff responses without accepting secret fields", () => {
    expect(adminRoleSchema.parse(role)).toEqual(role);
    expect(adminRoleSchema.safeParse({ ...role, passwordHash: "secret" }).success).toBe(false);

    const staffRole = {
      id: role.id,
      key: role.key,
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      isSystem: role.isSystem
    } as const;
    const staff = {
      id: "a58ddb2f-826a-44f4-a447-19eaa31f5d04",
      email: "admin@example.test",
      displayName: "Admin User",
      status: "ACTIVE",
      role: staffRole,
      version: 3,
      lastLoginAt: null,
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:00.000Z"
    } as const;

    expect(adminStaffSchema.parse(staff)).toEqual(staff);
    expect(adminRoleSummarySchema.parse(staffRole)).toEqual(staffRole);
    expect(adminStaffSchema.safeParse({ ...staff, passwordHash: "secret" }).success).toBe(false);
  });

  it("normalizes staff identity inputs and bounds profile/password mutations", () => {
    expect(
      createStaffInputSchema.parse({
        email: "  ADMIN@Example.Test ",
        displayName: "  Admin   User ",
        roleId: "4d4dd67b-8f16-4f1e-9f56-c01a35ace4e2",
        temporaryPassword: "long-enough-temporary"
      })
    ).toMatchObject({ email: "admin@example.test", displayName: "Admin User" });
    expect(
      updateProfileInputSchema.parse({ displayName: "  Admin   User ", expectedVersion: 4 })
    ).toEqual({ displayName: "Admin User", expectedVersion: 4 });
    expect(
      changePasswordInputSchema.safeParse({ currentPassword: "old", newPassword: "too-short" })
        .success
    ).toBe(false);
  });

  it("provides reusable pagination and stable spec-owned error codes", () => {
    const schema = paginatedResponseSchema(adminRoleSchema);
    expect(
      schema.parse({ items: [role], page: 1, pageSize: 25, total: 1, totalPages: 1 })
    ).toMatchObject({ total: 1, totalPages: 1 });
    expect(administrationErrorCodeSchema.parse("ROLE_SYSTEM_PROTECTED")).toBe(
      "ROLE_SYSTEM_PROTECTED"
    );
    expect(administrationErrorCodeSchema.safeParse("SYSTEM_ROLE_DELETE_FORBIDDEN").success).toBe(
      false
    );
    expect(administrationErrorCodeSchema.parse("STAFF_CREDENTIAL_SETUP_REQUIRED")).toBe(
      "STAFF_CREDENTIAL_SETUP_REQUIRED"
    );
  });

  it("accepts only allowlisted audit detail metadata", () => {
    const detail = {
      id: "1db6a193-3a52-4e75-b7bb-aed4afebdb4f",
      action: "role.update",
      entityType: "Role",
      entityId: role.id,
      actor: { id: "a58ddb2f-826a-44f4-a447-19eaa31f5d04", displayName: "Admin User" },
      createdAt: "2026-10-01T00:00:00.000Z",
      metadata: {
        expectedVersion: 1,
        finalVersion: 2,
        changedFields: ["permissions"],
        addedPermissionKeys: ["roles.read"]
      }
    };

    expect(adminAuditDetailSchema.parse(detail)).toEqual(detail);
    expect(
      adminAuditDetailSchema.safeParse({ ...detail, metadata: { passwordHash: "secret" } }).success
    ).toBe(false);
  });

  it("validates the permission catalogue and safe role deletion projections", () => {
    const catalogue = {
      modules: [
        {
          key: "administration",
          labelKey: "admin.permissionModules.administration",
          order: 110,
          permissions: [
            {
              key: "roles.read",
              module: "administration",
              action: "view",
              labelKey: "admin.permissions.roles.read.label",
              descriptionKey: "admin.permissions.roles.read.description",
              dependencies: [],
              order: 360
            }
          ]
        }
      ],
      integrity: { status: "OK", unknownPermissionKeys: [] }
    };
    expect(adminPermissionCatalogueSchema.parse(catalogue)).toEqual(catalogue);
    expect(
      adminPermissionCatalogueSchema.safeParse({
        ...catalogue,
        modules: [{ ...catalogue.modules[0], permissions: [{ key: "root.shell" }] }]
      }).success
    ).toBe(false);

    const preview = {
      id: role.id,
      key: role.key,
      isSystem: false,
      version: 2,
      assignedStaffCount: 1,
      staff: [
        {
          id: "a58ddb2f-826a-44f4-a447-19eaa31f5d04",
          displayName: "Admin User",
          status: "ACTIVE"
        }
      ]
    } as const;
    expect(adminRoleDeletePreviewSchema.parse(preview)).toEqual(preview);
    expect(
      adminRoleDeleteResultSchema.parse({
        id: role.id,
        assignedStaffCount: 1,
        replacementRoleId: "d95fa140-42b8-41bb-b777-763c60ef2186"
      })
    ).toMatchObject({ assignedStaffCount: 1 });
  });
});
