import type { AdminMessageKey } from "./messages/catalog";
import type { AdminTranslator } from "./translator";
import { readLoginAttemptsRemaining } from "../lib/login-feedback";

const administrationCodeKeys = {
  MFA_ROLE_REQUIRED: "system.access.roleRequired",
  MFA_STAFF_REQUIRED: "system.access.roleStaffRequired",
  ODOO_VERSION_CONFLICT: "odoo.errors.stale",
  ODOO_MAPPING_INCOMPATIBLE: "odoo.errors.incompatible",
  STAFF_SETUP_REQUIRED: "administration.staff.setupRequired",
  STAFF_INVITATION_PENDING: "system.access.invitationPartial",
  ODOO_SIMULATION_DISABLED: "odoo.errors.disabled",
  ODOO_RETRY_UNAVAILABLE: "odoo.errors.unavailable",
  FEATURE_CATEGORY_IN_CARDS: "content.taxonomy.linkedCards",
  TAXONOMY_IN_USE: "content.taxonomy.blocked",
  FEATURE_CARD_IMAGE_UNAVAILABLE: "content.features.validation.image",
  FEATURE_CATEGORY_IMAGE_UNAVAILABLE: "content.features.validation.image",
  FEATURE_CATEGORY_IMAGE_IN_USE: "content.taxonomy.imageInUse",
  FEATURE_CATEGORY_CONFLICT: "content.taxonomy.stale",
  ROLE_NOT_FOUND: "administration.roles.errors.loadOne",
  ROLE_SYSTEM_PROTECTED: "administration.roles.errors.systemProtected",
  ROLE_SUPER_ADMIN_PERMISSIONS_LOCKED: "administration.roles.errors.superAdminLocked",
  ROLE_IN_USE_REPLACEMENT_REQUIRED: "administration.roles.errors.replacementRequired",
  ROLE_REPLACEMENT_INVALID: "administration.roles.errors.replacementInvalid",
  ROLE_VERSION_CONFLICT: "administration.roles.errors.versionConflict",
  ROLE_NAME_CONFLICT: "administration.roles.errors.nameConflict",
  PERMISSION_UNKNOWN: "administration.roles.errors.permissionUnknown",
  PERMISSION_DEPENDENCY_INVALID: "administration.roles.errors.permissionDependency",
  CURRENT_PASSWORD_INVALID: "profile.errors.currentPassword",
  PASSWORD_REUSE_FORBIDDEN: "profile.errors.passwordReuse",
  STAFF_ARCHIVED: "administration.staff.errors.archived",
  STAFF_CREDENTIAL_SETUP_REQUIRED: "administration.staff.errors.credentialSetup",
  STAFF_EMAIL_CONFLICT: "administration.staff.errors.emailConflict",
  STAFF_NOT_FOUND: "administration.staff.errors.loadOne",
  STAFF_SELF_STATUS_FORBIDDEN: "administration.staff.errors.selfStatus",
  STAFF_VERSION_CONFLICT: "administration.staff.errors.versionConflict",
  LAST_ACTIVE_SUPER_ADMIN: "administration.staff.errors.lastActiveSuperAdmin",
  INVALID_STAFF_TRANSITION: "administration.staff.errors.invalidTransition",
  AUDIT_LOG_NOT_FOUND: "administration.audit.errors.notFound"
} as const satisfies Record<string, AdminMessageKey>;

function readStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  return typeof error.status === "number" ? error.status : null;
}

function readCode(error: unknown) {
  if (typeof error !== "object" || error === null || !("body" in error)) return null;
  const body = error.body;
  if (typeof body !== "object" || body === null || !("code" in body)) return null;
  return typeof body.code === "string" ? body.code : null;
}

export function localizeAdminError(
  error: unknown,
  translator: AdminTranslator,
  fallbackKey: AdminMessageKey
) {
  if (error instanceof TypeError) return translator.t("common.errors.network");
  const code = readCode(error);
  if (code === "MFA_ROLE_MEMBERS_PENDING") {
    const { missing } = (error as { body: { missing: number } }).body;
    return translator.t("system.access.rolePending", { missing: translator.number(missing) });
  }
  if (code === "PASSWORD_TOO_SHORT") {
    const { minimum } = (error as { body: { minimum?: number } }).body;
    return translator.t("system.access.tooShort", {
      minimum: translator.number(typeof minimum === "number" ? minimum : 12)
    });
  }
  if (code && code in administrationCodeKeys) {
    return translator.t(administrationCodeKeys[code as keyof typeof administrationCodeKeys]);
  }

  switch (readStatus(error)) {
    case 401:
      return translator.t("common.errors.authenticationRequired");
    case 403:
      return translator.t("common.errors.forbidden");
    case 404:
      return translator.t("common.errors.notFound");
    case 409:
      return translator.t("common.errors.conflict");
    case 429:
      return translator.t("common.errors.rateLimited");
    default:
      return translator.t(fallbackKey);
  }
}

export function localizeLoginError(error: unknown, translator: AdminTranslator) {
  if (error instanceof TypeError) return translator.t("common.errors.network");

  switch (readStatus(error)) {
    case 401: {
      const attemptsRemaining = readLoginAttemptsRemaining(error);
      const invalidCredentials = translator.t("auth.login.errors.invalidCredentials");
      return attemptsRemaining !== null && attemptsRemaining > 0
        ? `${invalidCredentials} ${translator.plural(
            "auth.login.errors.attemptsRemaining",
            attemptsRemaining
          )}`
        : invalidCredentials;
    }
    case 429:
      return translator.t("auth.login.errors.rateLimited");
    default:
      return translator.t("auth.login.unable");
  }
}
