"use client";

import type {
  AdminPermissionCatalogue,
  AdminRole,
  CreateRoleInput,
  PermissionKey,
  UpdateRoleInput
} from "@taskedin/shared-types-validation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ZodError } from "zod";

import { AdminDialog } from "../../../components/admin-dialog";
import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { LocalizedField } from "../../../components/localized-field";
import { Button, ErrorState, Field, SelectInput, TextareaInput } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  buildRoleMutation,
  createRoleFormValues,
  removedRolePermissions,
  type RoleFormValues
} from "./role-form-state";
import { PermissionImpactList, RolePermissionMatrix } from "./role-permission-matrix";
import styles from "./roles.module.css";

export function RoleDialog({
  catalogue,
  grantable,
  isLoading,
  loadError,
  mode,
  onClose,
  onSave,
  open,
  role,
  roleOptions
}: Readonly<{
  catalogue: AdminPermissionCatalogue | null;
  grantable?: readonly string[];
  isLoading: boolean;
  loadError: string | null;
  mode: "create" | "view" | "edit";
  onClose: () => void;
  onSave: (input: CreateRoleInput | UpdateRoleInput) => Promise<void>;
  open: boolean;
  role: AdminRole | null;
  roleOptions: AdminRole[];
}>) {
  const i18n = useAdminI18n();
  const { locale, number, t } = i18n;
  const isEdit = mode === "edit";
  const isView = mode === "view";
  const superAdminLocked = isEdit && role?.key === "super_admin";
  const permissionsLocked = isView || superAdminLocked;
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pendingPermissionRemoval, setPendingPermissionRemoval] = useState<{
    next: PermissionKey[];
    removed: PermissionKey[];
  } | null>(null);
  const [pendingSave, setPendingSave] = useState<{
    input: UpdateRoleInput;
    removed: PermissionKey[];
  } | null>(null);
  const [isConfirmedSaveBusy, setIsConfirmedSaveBusy] = useState(false);
  const {
    clearErrors,
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError,
    setValue,
    watch
  } = useForm<RoleFormValues>({ defaultValues: createRoleFormValues(role) });
  const permissionKeys = watch("permissionKeys");
  const sourceRoleId = watch("sourceRoleId");
  const nameAr = watch("nameAr");
  const nameEn = watch("nameEn");

  useEffect(() => {
    reset(createRoleFormValues(role));
    setConfirmDiscard(false);
    setPendingPermissionRemoval(null);
    setPendingSave(null);
  }, [open, reset, role]);

  const reportSaveError = (reason: unknown) => {
    if (reason instanceof ZodError) {
      for (const issue of reason.issues) {
        const field = issue.path[0] as keyof RoleFormValues | undefined;
        if (field)
          setError(field, {
            message: t(`administration.roles.validation.${field}`),
            type: "validate"
          });
      }
      return;
    }
    setError("root.server", {
      message: localizeAdminError(reason, i18n, "administration.roles.errors.save"),
      type: "server"
    });
  };

  const persistRole = async (input: CreateRoleInput | UpdateRoleInput) => {
    try {
      await onSave(input);
      reset(createRoleFormValues(null));
      return true;
    } catch (reason) {
      reportSaveError(reason);
      return false;
    }
  };

  const submit = handleSubmit(async (values) => {
    clearErrors();
    if (isView || (isEdit && !role)) return;
    try {
      const input = buildRoleMutation(values, isEdit ? role : null);
      if (isEdit && role && "expectedVersion" in input && role.assignedStaffCount > 0) {
        const removed = removedRolePermissions(role.permissionKeys, input.permissionKeys);
        if (removed.length) {
          setPendingSave({ input, removed });
          return;
        }
      }
      await persistRole(input);
    } catch (reason) {
      reportSaveError(reason);
    }
  });

  if (confirmDiscard)
    return (
      <ConfirmationDialog
        confirmLabel={t("administration.roles.discard.confirm")}
        description={t("administration.roles.discard.description")}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={onClose}
        title={t("administration.roles.discard.title")}
      />
    );

  if (pendingPermissionRemoval)
    return (
      <ConfirmationDialog
        confirmLabel={t("administration.roles.permissionRemoval.confirm")}
        description={t("administration.roles.permissionRemoval.description", {
          count: number(pendingPermissionRemoval.removed.length)
        })}
        onCancel={() => setPendingPermissionRemoval(null)}
        onConfirm={() => {
          setValue("permissionKeys", pendingPermissionRemoval.next, { shouldDirty: true });
          setPendingPermissionRemoval(null);
        }}
        title={t("administration.roles.permissionRemoval.title")}
        tone="primary"
      >
        <PermissionImpactList keys={pendingPermissionRemoval.removed} />
      </ConfirmationDialog>
    );

  if (pendingSave && role)
    return (
      <ConfirmationDialog
        confirmLabel={t("administration.roles.updateImpact.confirm")}
        description={t("administration.roles.updateImpact.description", {
          permissions: number(pendingSave.removed.length),
          staff: number(role.assignedStaffCount)
        })}
        isBusy={isConfirmedSaveBusy}
        onCancel={() => setPendingSave(null)}
        onConfirm={() => {
          void (async () => {
            setIsConfirmedSaveBusy(true);
            const saved = await persistRole(pendingSave.input);
            setIsConfirmedSaveBusy(false);
            setPendingSave(null);
            if (!saved) return;
          })();
        }}
        title={t("administration.roles.updateImpact.title")}
      >
        <PermissionImpactList keys={pendingSave.removed} />
      </ConfirmationDialog>
    );

  const requestClose = () => (isDirty && !isView ? setConfirmDiscard(true) : onClose());
  return (
    <AdminDialog
      description={t(
        isView
          ? "administration.roles.dialog.viewDescription"
          : isEdit
            ? "administration.roles.dialog.editDescription"
            : "administration.roles.dialog.createDescription"
      )}
      footer={
        isView ? (
          <Button onClick={onClose} type="button" variant="secondary">
            {t("common.actions.close")}
          </Button>
        ) : (
          <>
            <Button
              disabled={isSubmitting}
              onClick={requestClose}
              type="button"
              variant="secondary"
            >
              {t("common.actions.cancel")}
            </Button>
            <Button
              disabled={isSubmitting || isLoading || Boolean(loadError) || (isEdit && !role)}
              form="role-form"
              type="submit"
            >
              {isSubmitting
                ? t("common.actions.working")
                : t(
                    isEdit
                      ? "administration.roles.actions.save"
                      : "administration.roles.actions.create"
                  )}
            </Button>
          </>
        )
      }
      isBusy={isSubmitting || isConfirmedSaveBusy}
      isDirty={!isView && isDirty}
      onClose={requestClose}
      onDiscardRequest={() => setConfirmDiscard(true)}
      open={open}
      size="wide"
      title={t(
        isView
          ? "administration.roles.dialog.viewTitle"
          : isEdit
            ? "administration.roles.dialog.editTitle"
            : "administration.roles.dialog.createTitle"
      )}
    >
      {loadError ? (
        <div className={styles.dialogState}>
          <ErrorState message={loadError} />
        </div>
      ) : isLoading || ((isEdit || isView) && !role) ? (
        <div className={styles.dialogState}>{t("administration.roles.dialog.loading")}</div>
      ) : !catalogue ? (
        <div className={styles.dialogState}>
          <ErrorState message={t("administration.roles.errors.catalogue")} />
        </div>
      ) : (
        <form className={styles.form} id="role-form" noValidate onSubmit={submit}>
          {errors.root?.server?.message ? (
            <ErrorState message={errors.root.server.message} />
          ) : null}
          {isView && role ? (
            <dl className={styles.roleOverview}>
              <div>
                <dt>{t("administration.roles.nameEn")}</dt>
                <dd dir="ltr">{role.nameEn}</dd>
              </div>
              <div>
                <dt>{t("administration.roles.nameAr")}</dt>
                <dd dir="rtl">{role.nameAr}</dd>
              </div>
              <div>
                <dt>{t("administration.roles.descriptionField")}</dt>
                <dd>{role.description || t("common.values.unavailable")}</dd>
              </div>
              <div>
                <dt>{t("administration.roles.assignments")}</dt>
                <dd>{number(role.assignedStaffCount)}</dd>
              </div>
            </dl>
          ) : (
            <div className={styles.formGrid}>
              <LocalizedField
                errors={{
                  ar: errors.nameAr?.message,
                  en: errors.nameEn?.message
                }}
                id="role-name"
                initialLanguage={locale}
                label={t("administration.roles.name")}
                onChange={(language, value) =>
                  setValue(language === "ar" ? "nameAr" : "nameEn", value, {
                    shouldDirty: true
                  })
                }
                required
                value={{ ar: nameAr, en: nameEn }}
              />
              <Field
                error={errors.description?.message}
                label={t("administration.roles.descriptionField")}
              >
                <TextareaInput rows={3} {...register("description")} />
              </Field>
              {!isEdit ? (
                <Field className={styles.fullWidth} label={t("administration.roles.inheritFrom")}>
                  <SelectInput
                    value={sourceRoleId}
                    onChange={(event) => {
                      const value = event.target.value;
                      setValue("sourceRoleId", value, { shouldDirty: true });
                      const source = roleOptions.find((candidate) => candidate.id === value);
                      if (source)
                        setValue("permissionKeys", source.permissionKeys, { shouldDirty: true });
                    }}
                  >
                    <option value="">{t("administration.roles.inheritNone")}</option>
                    {roleOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {locale === "ar" ? option.nameAr : option.nameEn}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              ) : null}
            </div>
          )}
          <RolePermissionMatrix
            grantable={grantable}
            catalogue={catalogue}
            disabled={permissionsLocked}
            onChange={(next) => setValue("permissionKeys", next, { shouldDirty: true })}
            onRemovalImpact={setPendingPermissionRemoval}
            permissionKeys={permissionKeys}
            superAdminLocked={superAdminLocked}
          />
        </form>
      )}
    </AdminDialog>
  );
}
