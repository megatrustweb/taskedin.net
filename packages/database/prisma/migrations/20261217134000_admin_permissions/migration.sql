-- Granular authorization. Carry over only rights previously checked by these endpoints.
-- New system controls and permanent staff deletion are initially restricted to Super Admin.
BEGIN;

INSERT INTO "Permission" ("id", "key", "description", "updatedAt")
SELECT gen_random_uuid()::text, p.key, p.description, CURRENT_TIMESTAMP
FROM (VALUES
  ('pages.delete', 'Permanently delete pages'),
  ('features.delete', 'Permanently delete features'),
  ('blog.delete', 'Permanently delete articles'),
  ('features.taxonomy.delete', 'Delete feature categories'),
  ('blog.taxonomy.delete', 'Delete blog categories and tags'),
  ('app_download.read', 'View app download metrics'),
  ('popups.read', 'View popups and types'),
  ('popups.write', 'Manage popups and type defaults'),
  ('popups.publish', 'Publish popup campaigns'),
  ('popup_leads.read', 'View popup leads'),
  ('popup_leads.write', 'Update popup lead status'),
  ('quotes.read', 'View quote requests'),
  ('quotes.write', 'Update quote request status'),
  ('forms.types.write', 'Manage service request types'),
  ('staff.delete', 'Permanently delete archived staff'),
  ('system.logs.read', 'View system logs'),
  ('system.email.test', 'Send a test email'),
  ('system.jobs.retry', 'Retry background jobs'),
  ('system.sessions.revoke', 'Revoke staff sessions'),
  ('system.uploads.write', 'Configure upload policy'),
  ('system.backups.read', 'View backup status')
) AS p(key, description)
ON CONFLICT ("key") DO NOTHING;

WITH rights(key, previous, extra) AS (
 VALUES
  ('pages.delete', 'pages.write', NULL),
  ('features.delete', 'features.write', 'pages.write'),
  ('blog.delete', 'blog.write', 'pages.write'),
  ('features.taxonomy.delete', 'features.write', NULL),
  ('blog.taxonomy.delete', 'blog.write', NULL),
  ('app_download.read', 'pages.read', NULL),
  ('popups.read', 'pages.read', NULL),
  ('popups.write', 'pages.write', NULL),
  ('popups.publish', 'pages.publish', NULL),
  ('popup_leads.read', 'forms.read', NULL),
  ('popup_leads.write', 'forms.write', NULL),
  ('quotes.read', 'forms.read', NULL),
  ('quotes.write', 'forms.write', NULL),
  ('forms.types.write', 'forms.write', NULL)
)
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
LEFT JOIN rights ON rights.key = p."key"
WHERE (r."key" = 'super_admin' AND p."key" IN (
 'pages.delete',
 'features.delete',
 'blog.delete',
 'features.taxonomy.delete',
 'blog.taxonomy.delete',
 'app_download.read',
 'popups.read',
 'popups.write',
 'popups.publish',
 'popup_leads.read',
 'popup_leads.write',
 'quotes.read',
 'quotes.write',
 'forms.types.write',
 'staff.delete',
 'system.logs.read',
 'system.email.test',
 'system.jobs.retry',
 'system.sessions.revoke',
 'system.uploads.write',
 'system.backups.read'
))
OR (
  EXISTS (SELECT FROM "RolePermission" rp JOIN "Permission" granted ON granted."id" = rp."permissionId"
    WHERE rp."roleId" = r."id" AND granted."key" = rights.previous)
  AND (rights.extra IS NULL OR EXISTS (SELECT FROM "RolePermission" rp JOIN "Permission" granted ON granted."id" = rp."permissionId"
    WHERE rp."roleId" = r."id" AND granted."key" = rights.extra))
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

COMMIT;
