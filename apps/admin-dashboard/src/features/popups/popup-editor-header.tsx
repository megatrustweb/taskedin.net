"use client";

import {
  Archive,
  ArrowLeft,
  Ban,
  Copy,
  Eye,
  ListChecks,
  Play,
  RefreshCcw,
  Save,
  Trash2
} from "lucide-react";
import Link from "next/link";

import {
  TableActionsMenu,
  type TableActionItem
} from "../../components/data-table/table-actions-menu";
import { GlobalTooltip } from "../../components/global-tooltip";
import { Badge, Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminTranslator } from "../../i18n/translator";
import {
  localizedPopupAction,
  localizedPopupName,
  localizedPopupStatus
} from "./popup-localization";
import type { PopupCampaignDetail } from "./types";
import styles from "./popup-editor.module.css";

export function PopupEditorHeader({
  canPublish,
  canReadForms,
  canWrite,
  defaultsMode = false,
  formName,
  isDirty,
  isWorking,
  onAction,
  onDuplicate,
  onPreview,
  popup
}: Readonly<{
  canPublish: boolean;
  canReadForms: boolean;
  canWrite: boolean;
  defaultsMode?: boolean;
  formName: string;
  isDirty: boolean;
  isWorking: boolean;
  onAction: (action: "activate" | "deactivate" | "archive" | "reset" | "delete") => void;
  onDuplicate: () => void;
  onPreview: () => void;
  popup: PopupCampaignDetail | null;
}>) {
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const backLabel = t(defaultsMode ? "popups.types.back" : "popups.editor.back");
  const saveLabel = t(
    defaultsMode ? "popups.types.save" : popup ? "popups.editor.save" : "popups.editor.create"
  );
  const title =
    formName.trim() ||
    (popup
      ? localizedPopupName(locale, popup, t("common.values.unavailable"))
      : t(defaultsMode ? "shell.navigation.popupTypes" : "popups.editor.new"));
  const actions = popup
    ? popupActionItems({
        canPublish,
        canWrite,
        isDirty,
        isWorking,
        onAction,
        onDuplicate,
        popup,
        translator: i18n
      })
    : [];

  return (
    <header className="page-editor-header" data-page-editor-header="true">
      <div className="page-editor-header__identity">
        <GlobalTooltip content={backLabel}>
          <Link
            aria-label={backLabel}
            className="page-editor-back"
            href={defaultsMode ? "/popups/types" : "/popups"}
          >
            <ArrowLeft aria-hidden size={19} />
          </Link>
        </GlobalTooltip>
        <div className="page-editor-header__copy">
          <div className="page-editor-header__title-row">
            <h1 className={`${styles.headerTitle} popup-editor-title`} title={title}>
              {title}
            </h1>
            {popup ? (
              <Badge tone={popup.status === "ACTIVE" ? "green" : "orange"}>
                {localizedPopupStatus(popup.status, i18n)}
              </Badge>
            ) : (
              <Badge>{t(defaultsMode ? "popups.types.defaults" : "popups.editor.newStatus")}</Badge>
            )}
            {isDirty ? (
              <span className="page-editor-unsaved">{t("popups.editor.unsaved")}</span>
            ) : null}
          </div>
          <p className="page-editor-header__subtitle">
            {popup
              ? t(
                  popup.kind === "OFFER"
                    ? "popups.editor.offerCampaign"
                    : "popups.editor.contactCampaign"
                )
              : t(defaultsMode ? "popups.types.hint" : "popups.editor.createDescription")}
          </p>
        </div>
      </div>
      <div className="page-editor-header__actions">
        {popup ? (
          <GlobalTooltip content={t("popups.actions.preview")}>
            <Button
              aria-label={t("popups.actions.preview")}
              onClick={onPreview}
              type="button"
              variant="secondary"
            >
              <Eye aria-hidden size={17} /> <span>{t("popups.actions.preview")}</span>
            </Button>
          </GlobalTooltip>
        ) : null}
        {popup?.kind === "CONTACT_FORM" && canReadForms ? (
          <GlobalTooltip content={t("popups.editor.viewLeads")}>
            <Link
              aria-label={t("popups.editor.viewLeads")}
              className="button secondary"
              href={`/popups/leads?popupCampaignId=${encodeURIComponent(popup.id)}`}
            >
              <ListChecks aria-hidden size={17} /> <span>{t("popups.editor.viewLeads")}</span>
            </Link>
          </GlobalTooltip>
        ) : null}
        <GlobalTooltip content={saveLabel}>
          <Button
            aria-label={saveLabel}
            disabled={!canWrite || isWorking}
            form="popup-editor-form"
            type="submit"
          >
            <Save aria-hidden size={17} />
            <span>{popup ? t("common.actions.save") : saveLabel}</span>
          </Button>
        </GlobalTooltip>
        {actions.length ? (
          <TableActionsMenu items={actions} label={t("popups.editor.actions")} />
        ) : null}
      </div>
    </header>
  );
}

export function popupActionItems({
  canPublish,
  canWrite,
  isDirty,
  isWorking,
  onAction,
  onDuplicate,
  popup,
  translator
}: {
  canPublish: boolean;
  canWrite: boolean;
  isDirty: boolean;
  isWorking: boolean;
  onAction: (action: "activate" | "deactivate" | "archive" | "reset" | "delete") => void;
  onDuplicate: () => void;
  popup: PopupCampaignDetail;
  translator?: AdminTranslator;
}): TableActionItem[] {
  const stateLocked = isDirty || isWorking;
  const items: TableActionItem[] = [];
  if (canWrite) {
    items.push({
      disabled: stateLocked,
      icon: <Copy aria-hidden size={17} />,
      label: translator ? localizedPopupAction("duplicate", translator) : "Duplicate",
      onSelect: onDuplicate
    });
  }
  if (popup.status !== "ACTIVE") {
    items.push({
      disabled: !canPublish || stateLocked,
      icon: <Play aria-hidden size={17} />,
      label: translator ? localizedPopupAction("activate", translator) : "Activate",
      onSelect: () => onAction("activate")
    });
  } else {
    items.push({
      disabled: !canWrite || stateLocked,
      icon: <Ban aria-hidden size={17} />,
      label: translator ? localizedPopupAction("deactivate", translator) : "Deactivate",
      onSelect: () => onAction("deactivate")
    });
  }
  if (canWrite) {
    items.push({
      disabled: stateLocked,
      icon: <RefreshCcw aria-hidden size={17} />,
      label: translator ? localizedPopupAction("reset", translator) : "Reset dismissal",
      onSelect: () => onAction("reset")
    });
  }
  if (popup.status !== "ARCHIVED" && canWrite) {
    items.push({
      disabled: stateLocked,
      icon: <Archive aria-hidden size={17} />,
      label: translator ? localizedPopupAction("archive", translator) : "Archive",
      onSelect: () => onAction("archive")
    });
  }
  if (
    canWrite &&
    (popup.status === "ARCHIVED" || (popup.status === "DRAFT" && popup.activatedAt === null))
  ) {
    items.push({
      disabled: stateLocked,
      icon: <Trash2 aria-hidden size={17} />,
      label: translator ? localizedPopupAction("delete", translator) : "Delete",
      onSelect: () => onAction("delete"),
      tone: "danger"
    });
  }
  return items;
}
