-- The single-role RBAC migration requires the content-editor role so it can
-- deterministically assign and disable any staff record without a role.
-- Production-like databases already own these seed rows; a fresh migration
-- chain does not, so establish only the two immutable system identities here.
INSERT INTO "Role" (
  "id",
  "key",
  "nameAr",
  "nameEn",
  "description",
  "createdAt",
  "updatedAt"
)
VALUES
  (
    'taskedin-role-super-admin',
    'super_admin',
    'مدير عام',
    'Super Admin',
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    'taskedin-role-content-editor',
    'content_editor',
    'محرر محتوى',
    'Content Editor',
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("key") DO NOTHING;
