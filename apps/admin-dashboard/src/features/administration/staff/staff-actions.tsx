"use client";

import type { StaffStatus } from "@taskedin/shared-types-validation";
import { Archive, ArchiveRestore, KeyRound, Trash2, UserCheck, UserX } from "lucide-react";

import { TableRowActions } from "../../../components/data-table/table-row-actions";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { StaffLifecycleAction } from "../api";

export function getStaffLifecycleActions(
  status: StaffStatus,
  isSelf: boolean,
  canWrite: boolean,
  setupPending = false
): StaffLifecycleAction[] {
  if (!canWrite || isSelf) return [];
  if (status === "ACTIVE") return ["disable", "archive"];
  if (status === "DISABLED") return setupPending ? ["archive"] : ["enable", "archive"];
  return ["restore"];
}

export function canEditStaff(status: StaffStatus, canWrite: boolean) {
  return canWrite && status !== "ARCHIVED";
}

function actionIcon(action: StaffLifecycleAction) {
  if (action === "enable") return <UserCheck aria-hidden size={17} />;
  if (action === "disable") return <UserX aria-hidden size={17} />;
  if (action === "archive") return <Archive aria-hidden size={17} />;
  return <ArchiveRestore aria-hidden size={17} />;
}

export function StaffActions({
  canWrite,
  isSelf,
  onDelete,
  onPassword,
  staffId,
  onEdit,
  onLifecycle,
  setupPending,
  status
}: Readonly<{
  canWrite: boolean;
  isSelf: boolean;
  onDelete?: () => void;
  onPassword?: () => void;
  staffId?: string;
  setupPending?: boolean;
  onEdit: () => void;
  onLifecycle: (action: StaffLifecycleAction) => void;
  status: StaffStatus;
}>) {
  const { t } = useOptionalAdminI18n();
  const actions = getStaffLifecycleActions(status, isSelf, canWrite, setupPending);
  if (!canWrite) return <span aria-hidden>—</span>;

  return (
    <TableRowActions
      triggerId={"staff-actions-" + staffId}
      edit={
        !canEditStaff(status, canWrite)
          ? undefined
          : { label: t("administration.staff.actions.edit"), onSelect: onEdit }
      }
      hideEmptyMenu
      items={[
        ...(status !== "ARCHIVED" && onPassword
          ? [
              {
                icon: <KeyRound size={17} aria-hidden />,
                label: t("system.access.changePassword"),
                onSelect: onPassword
              }
            ]
          : []),
        ...actions.map((action) => ({
          icon: actionIcon(action),
          label: t(`administration.staff.actions.${action}`),
          onSelect: () => onLifecycle(action),
          tone:
            action === "archive" || action === "disable"
              ? ("danger" as const)
              : ("neutral" as const)
        })),
        ...(status === "ARCHIVED" && !isSelf && onDelete
          ? [
              {
                tone: "danger" as const,
                icon: <Trash2 aria-hidden size={17} />,
                label: t("administration.staff.delete.title"),
                onSelect: onDelete
              }
            ]
          : [])
      ]}
      moreLabel={t("administration.staff.actions.more")}
    />
  );
}
