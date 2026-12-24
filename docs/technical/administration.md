# Administration and staff access

```mermaid
flowchart TD
    Role[Select role] --> Grants[Resolve permissions and dependencies]
    Grants --> Assign{Actor may grant this access?}
    Assign -->|No| Stop[Reject assignment]
    Assign -->|Yes| Factor{Enrollment requirement met?}
    Factor -->|No| Enroll[Enroll before assigning protected role]
    Factor -->|Yes| Save[Apply versioned change with audit]
    Save --> Verify[Recheck access on protected request]
```

See [authenticator enrollment](system-security-mail.md#authenticator-enrollment) for MFA role requirements and [session checks](security.md#staff-authentication) for runtime enforcement.

## Authorization model

The [shared catalogue](../../packages/shared-types-validation/src/admin-permissions.ts) defines the permission keys and dependencies. The role editor expands dependencies, groups permissions by module and supports search in either admin locale. Shared validation rejects unknown keys and incomplete selections. Only a Super Admin may change a system role or grant the Super Admin role. A delegated administrator may only assign and manage permissions within their own effective access.

The admin shell filters inaccessible links, nested menus and empty groups. A direct visit to a restricted editor or list renders the localized 403 panel before mounting the page. The API independently checks the authenticated staff record, operation and target. Register new routes in both the sidebar configuration and the route policy when editing requires more access than listing. Add controller permissions, localized permission descriptions and positive and negative tests for each new operation.

Migration `20261217134000_admin_permissions` splits previously bundled rights. It preserves staff role assignments and copies equivalent grants from existing permissions. Newly introduced operational privileges and permanent staff removal start with Super Admin only.

The [provider migration](../../packages/database/prisma/migrations/20261217170500_provider_profiles/migration.sql) initially grants the new provider permissions to Super Admin. Grant only the operations each staff member needs. Changing a provider or enabling Odoo delivery requires fresh verification.

| Operation               | Required permissions and behavior                                                                                                                                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General pages           | `pages.read`, `pages.write`, `pages.publish` and `pages.delete` control distinct actions. Composition editing uses `page_builder.write` and the block catalogue.                                                                                                                                         |
| Features and blog posts | Page actions additionally check the corresponding `features.*` or `blog.*` right. Page lists and private previews respect the page purpose. Taxonomy removal uses the domain's `taxonomy.delete` right. Deleting assigned pages also requires page removal rights and publication access where relevant. |
| Popups                  | `popups.read`, `popups.write`, `popups.publish` cover campaigns and type defaults. `popup_leads.read` and `popup_leads.write` control lead access separately.                                                                                                                                            |
| Service requests        | `forms.types.write` controls request types. CSV export requires `forms.read` and `forms.export`. Quote records are omitted unless the caller also has `quotes.read`.                                                                                                                                     |
| Pricing and analytics   | Quote requests use `quotes.read` and `quotes.write`. App download metrics use `app_download.read`.                                                                                                                                                                                                       |
| Operations              | The system area requires `system.read`. Sensitive actions use `system.logs.read`, `system.backups.read`, `system.jobs.retry`, `system.email.test`, `system.sessions.revoke` or `system.uploads.write`.                                                                                                   |
| Odoo integration        | `odoo.read` is the base permission. Grant `odoo.configure` for routing, mapping and simulation, `odoo.retry` for eligible retries, `odoo.credentials.manage` for credentials, `odoo.connection.test` for checks and `odoo.activate` for activation or pause.                                             |
| SMTP provider           | `system.email.configure` requires `system.read` and `system.write`. Sending to the operator’s own address requires `system.email.test`. See [staff security and email](system-security-mail.md).                                                                                                         |

## Release roles and grants

The [1.1.0 content release](content-release.md) carries a reviewed role and grant set separately from the software. Compare effective permissions for existing assignees before importing. Check that a retained administrator can still sign in and manage roles. Test at least one denied request as a restricted editor. Do not copy a development account to grant access.

## Local role provisioning

After application migrations, run `corepack pnpm --filter @taskedin/database roles:provision` against a local PostgreSQL database. The command checks the connection hostname for loopback, creates missing roles and audits each creation in one serializable transaction. Existing keys keep their names and grants. No staff member is reassigned. This command is separate from deployment and database seeding.

| Role               | Responsibilities                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| Page Author        | Edit general pages, compose sections and manage media.                                                 |
| Publishing Manager | Edit and publish pages, features and articles, compose sections and manage media.                      |
| Campaign Manager   | Manage and publish popups, select pages and managed links, manage media and read app download metrics. |
| Pricing Specialist | Maintain pricing, select existing media and follow up on quotes.                                       |
| Customer Support   | Update service requests, popup leads and quotes.                                                       |
| Audit Reviewer     | Read audit events and role assignments at the role level.                                              |

The [preset definitions](../../packages/database/scripts/editorial-roles.ts) specify the exact grants. None of these presets includes staff administration, permanent page removal, permission management, operations or CSV export.

## Staff removal

Archive an account before permanent deletion. The admin dialog requires the target email for confirmation. The browser sends only `expectedVersion` to `POST /api/v1/staff/:id/purge`. The API checks the trusted admin origin and requires `staff.read`, `staff.write` and `staff.delete`.

The removal transaction locks the Super Admin scope and target row, rechecks actor rights and the target role, rejects self-removal and stale versions, and requires an archived target. Removing an archived Super Admin also requires an active Super Admin to remain. The conditional deletion and `staff.delete` audit event commit together. Earlier audit records keep their actor identifiers. Refresh a stale row and confirm the correct account again.

## Staff password management

Only an active Super Admin with `staff.read` and `staff.write` may use **Set new password** in Staff Management. The operation `POST /api/v1/staff/:id/password` requires the operator's password, a fresh authenticator or recovery code when enrolled, the target's current version and a new password meeting the active policy. Restore archived accounts before changing credentials. Setting a password on a disabled or invited account leaves it disabled. Enable it separately when appropriate.

The service rechecks the role and active session under lock. The same transaction changes the password hash, advances the staff and session versions, revokes existing sessions, consumes reset links and removes outstanding invitations and incomplete enrollment. Existing active authenticators are preserved. A self-change signs the operator out too. The `staff.password_change` audit record contains versions and staff identifiers. The password-change notice uses the existing configured mail channel.

## Audit trail

The audit list requires `audit.read`. It accepts `sortBy` values `createdAt`, `actor`, `action` and `entityType`, with `sortDirection` set to `asc` or `desc`. Sorting and filtering run before pagination with deterministic tie breakers. Actor sorting uses a parameterized left join so deleting a staff member leaves their events visible. The details API projects only approved fields for each audit action. Add new event metadata explicitly to the audited projection and localize its display before exposing it.
