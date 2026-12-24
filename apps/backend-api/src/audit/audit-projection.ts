import {
  permissionCatalogue,
  isOdooErrorCode,
  isPermissionKey
} from "@taskedin/shared-types-validation";

const commonKeys = ["expectedVersion", "finalVersion", "changedFields"] as const;
const actionKeys: Record<string, readonly string[]> = {
  "odoo.settings_updated": [],
  "odoo.connection_updated": [],
  "odoo.connection_tested": [],
  "odoo.connection_activation": [],
  "odoo.credentials_rotated": [],
  "odoo.delivery_outcome": ["toStatus", "needsReview", "errorCode"],
  "system.email_provider_updated": [],
  "odoo.simulation_requested": [],
  "odoo.retry_requested": [],
  "odoo.trial.started": [],
  "odoo.trial.completed": ["toStatus", "needsReview", "errorCode"],
  "odoo.log.verified": ["toStatus", "needsReview", "errorCode"],
  "odoo.simulation_outcome": ["toStatus", "needsReview", "errorCode"],
  "role.create": ["addedPermissionKeys"],
  "role.update": ["addedPermissionKeys", "removedPermissionKeys"],
  "role.delete": ["affectedCount"],
  "role.staff_reassign": ["nextRoleId", "affectedCount"],
  "staff.create": ["nextRoleId"],
  "staff.delete": ["previousRoleId", "fromStatus"],
  "staff.password_change": [],
  "staff.update": [],
  "staff.role_change": ["previousRoleId", "nextRoleId"],
  "staff.enable": ["fromStatus", "toStatus"],
  "staff.disable": ["fromStatus", "toStatus"],
  "staff.archive": ["fromStatus", "toStatus"],
  "staff.restore": ["fromStatus", "toStatus"],
  "profile.update": [],
  "profile.password_change": [],
  "auth.password_reset_completed": []
};

export function projectAuditMetadata(action: string, metadata: unknown): Record<string, unknown> {
  const specific = actionKeys[action];
  if (!specific || typeof metadata !== "object" || metadata === null || Array.isArray(metadata))
    return {};
  const source = metadata as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of [...commonKeys, ...specific]) {
    const value = safeValue(key, source[key]);
    if (value !== undefined) output[key] = value;
  }
  return output;
}

function safeValue(key: string, value: unknown) {
  if (key === "needsReview") return typeof value === "boolean" ? value : undefined;
  if (key === "errorCode") return isOdooErrorCode(value) ? value : undefined;
  if (["expectedVersion", "finalVersion", "affectedCount"].includes(key)) {
    return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
  }
  if (["previousRoleId", "nextRoleId", "fromStatus", "toStatus"].includes(key)) {
    return typeof value === "string" && value.length <= 160 ? value : undefined;
  }
  if (key === "changedFields") {
    return safeStrings(value, (item) => item.length <= 80);
  }
  if (key === "addedPermissionKeys" || key === "removedPermissionKeys") {
    return safeStrings(value, isPermissionKey);
  }
  return undefined;
}

function safeStrings(value: unknown, predicate: (value: string) => boolean) {
  if (!Array.isArray(value) || value.length > permissionCatalogue.length) return undefined;
  const strings = value.filter(
    (item): item is string => typeof item === "string" && predicate(item)
  );
  return strings.length === value.length ? strings : undefined;
}
