import type { AdminTranslator } from "../../../i18n/translator";
import {
  adminDomainLabelKeys,
  formatAdminDomainLabel,
  type AdminDomainLabel
} from "../../../i18n/domain-labels";

export interface AuditLabel {
  known: boolean;
  text: string;
}

const actionSuffixLabels: Record<string, AdminDomainLabel> = {
  activate: "popupAction.activate",
  archive: "action.ARCHIVE",
  create: "action.CREATE",
  create_metadata: "action.CREATE",
  deactivate: "popupAction.deactivate",
  delete: "action.DELETE",
  delete_permanently: "action.DELETE",
  delete_with_contents: "action.DELETE",
  duplicate: "action.DUPLICATE",
  image_copy: "action.DUPLICATE",
  image_replace: "action.UPDATE",
  publish: "action.PUBLISH",
  reorder: "action.EDIT",
  restore: "action.RESTORE",
  role_change: "action.UPDATE",
  section_add: "action.CREATE",
  section_update: "action.UPDATE",
  soft_delete: "action.DELETE",
  status_update: "action.UPDATE",
  unpublish: "action.UNPUBLISH",
  update: "action.UPDATE",
  update_metadata: "action.UPDATE",
  upload: "auditAction.media.uploaded",
  upsert: "action.UPDATE"
};

function domainLabel(value: string, translator: Pick<AdminTranslator, "t">): AuditLabel | null {
  if (!(value in adminDomainLabelKeys)) return null;
  return {
    known: true,
    text: formatAdminDomainLabel(value as AdminDomainLabel, translator)
  };
}

export function auditActionLabel(
  action: string,
  translator: Pick<AdminTranslator, "t">
): AuditLabel {
  const exact = domainLabel(`auditAction.${action}`, translator);
  if (exact) return exact;
  const operation = action.split(".").at(-1) ?? action;
  const generic = actionSuffixLabels[operation];
  return generic
    ? { known: true, text: formatAdminDomainLabel(generic, translator) }
    : { known: false, text: action };
}

export function auditEntityLabel(
  entityType: string,
  translator: Pick<AdminTranslator, "t">
): AuditLabel {
  return (
    domainLabel(`auditEntity.${entityType}`, translator) ?? {
      known: false,
      text: entityType
    }
  );
}

export function auditChangedFieldLabel(
  field: string,
  translator: Pick<AdminTranslator, "t">
): AuditLabel {
  return domainLabel(`auditField.${field}`, translator) ?? { known: false, text: field };
}

export function auditPermissionLabel(
  permission: string,
  translator: Pick<AdminTranslator, "t">
): AuditLabel {
  return domainLabel(`permission.${permission}`, translator) ?? { known: false, text: permission };
}

export function auditStatusLabel(
  status: string,
  translator: Pick<AdminTranslator, "t">
): AuditLabel {
  return domainLabel(`status.${status}`, translator) ?? { known: false, text: status };
}
