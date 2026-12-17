import type { PrismaClient } from "@taskedin/database/client";
import { permissionCatalogue, type PermissionKey } from "@taskedin/shared-types-validation";

const permissionKeys = permissionCatalogue.map(({ key }) => key);

const contentEditorPermissionKeys = [
  "pages.read",
  "pages.write",
  "pages.publish",
  "page_builder.read",
  "page_builder.write",
  "templates.read",
  "blocks.read",
  "blocks.write",
  "media.read",
  "media.write",
  "blog.read",
  "blog.write",
  "blog.publish",
  "features.read",
  "features.write",
  "features.publish",
  "pricing.read",
  "pricing.write",
  "forms.read",
  "forms.write",
  "forms.export",
  "settings.read",
  "branding.read",
  "external_links.read",
  "navigation.read",
  "navigation.write",
  "audit.read",
  "pages.delete",
  "features.delete",
  "blog.delete",
  "features.taxonomy.delete",
  "blog.taxonomy.delete",
  "app_download.read",
  "popups.read",
  "popups.write",
  "popups.publish",
  "popup_leads.read",
  "popup_leads.write",
  "quotes.read",
  "quotes.write",
  "forms.types.write"
] as const satisfies readonly PermissionKey[];

export async function syncPermissionsAndRoles(
  prisma: PrismaClient,
  initializeManagedContent: boolean
): Promise<void> {
  for (const permission of permissionKeys) {
    await prisma.permission.upsert({
      where: { key: permission },
      update: {},
      create: { key: permission, description: `Permission: ${permission}` }
    });
  }

  const superAdmin = await prisma.role.upsert({
    where: { key: "super_admin" },
    update: { isSystem: true },
    create: {
      key: "super_admin",
      nameEn: "Super Admin",
      nameAr: "مدير عام",
      isSystem: true
    }
  });
  const contentEditor = await prisma.role.upsert({
    where: { key: "content_editor" },
    update: { isSystem: true },
    create: {
      key: "content_editor",
      nameEn: "Content Editor",
      nameAr: "محرر محتوى",
      isSystem: true
    }
  });
  const permissionKeySet = new Set<string>(permissionKeys);
  const permissions = (await prisma.permission.findMany()).filter(({ key }) =>
    permissionKeySet.has(key)
  );
  if (permissions.length !== permissionKeys.length) {
    throw new Error("Permission catalogue synchronization is incomplete.");
  }

  await prisma.rolePermission.deleteMany({
    where: {
      roleId: superAdmin.id,
      permissionId: { notIn: permissions.map(({ id }) => id) }
    }
  });

  for (const permission of permissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdmin.id, permissionId: permission.id } },
      update: {},
      create: { roleId: superAdmin.id, permissionId: permission.id }
    });
  }

  if (!initializeManagedContent) {
    return;
  }

  const editorPermissions = permissions.filter((permission) =>
    (contentEditorPermissionKeys as readonly string[]).includes(permission.key)
  );
  await prisma.rolePermission.deleteMany({
    where: {
      roleId: contentEditor.id,
      permissionId: { notIn: editorPermissions.map((permission) => permission.id) }
    }
  });

  for (const permission of editorPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: contentEditor.id, permissionId: permission.id }
      },
      update: {},
      create: { roleId: contentEditor.id, permissionId: permission.id }
    });
  }
}
