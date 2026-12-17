"use client";

import type { AdminRole, AdminRoleDeletePreview } from "@taskedin/shared-types-validation";
import { useState } from "react";

import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { ErrorState, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import styles from "./roles.module.css";

export function RoleDeleteDialog({
  error,
  isBusy,
  isLoading,
  onCancel,
  onConfirm,
  preview,
  role,
  roleOptions
}: Readonly<{
  error: string | null;
  isBusy: boolean;
  isLoading: boolean;
  onCancel: () => void;
  onConfirm: (replacementRoleId?: string) => void;
  preview: AdminRoleDeletePreview | null;
  role: AdminRole;
  roleOptions: AdminRole[];
}>) {
  const { locale, t } = useAdminI18n();
  const [replacementRoleId, setReplacementRoleId] = useState("");
  const requiresReplacement = Boolean(preview?.assignedStaffCount);
  const name = locale === "ar" ? role.nameAr : role.nameEn;
  return (
    <ConfirmationDialog
      confirmDisabled={isLoading || Boolean(error) || (requiresReplacement && !replacementRoleId)}
      confirmLabel={t("administration.roles.actions.delete")}
      description={t("administration.roles.delete.description", { name })}
      isBusy={isBusy || isLoading}
      onCancel={onCancel}
      onConfirm={() => onConfirm(replacementRoleId || undefined)}
      title={t("administration.roles.delete.title")}
    >
      {error ? <ErrorState message={error} /> : null}
      {isLoading ? (
        <p className={styles.assignedStaff}>{t("administration.roles.delete.loading")}</p>
      ) : null}
      {preview ? (
        <>
          <p className={styles.assignedStaff}>
            {t("administration.roles.delete.assigned", { count: preview.assignedStaffCount })}
          </p>
          {requiresReplacement ? (
            <Field label={t("administration.roles.delete.replacement")}>
              <SelectInput
                data-dialog-autofocus
                onChange={(event) => setReplacementRoleId(event.target.value)}
                value={replacementRoleId}
              >
                <option value="">{t("administration.roles.delete.selectReplacement")}</option>
                {roleOptions
                  .filter((option) => option.id !== role.id)
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {locale === "ar" ? option.nameAr : option.nameEn}
                    </option>
                  ))}
              </SelectInput>
            </Field>
          ) : null}
        </>
      ) : null}
    </ConfirmationDialog>
  );
}
