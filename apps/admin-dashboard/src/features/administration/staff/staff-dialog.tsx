"use client";

import { PasswordInput } from "../../../components/auth/password-input";

import type {
  AdminRoleSummary,
  AdminStaff,
  CreateStaffInput,
  UpdateStaffInput
} from "@taskedin/shared-types-validation";
import { ZodError } from "zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { AdminDialog } from "../../../components/admin-dialog";
import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { Button, ErrorState, Field, SelectInput, TextInput } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  buildStaffMutation,
  createStaffFormValues,
  type StaffFormValues
} from "./staff-form-state";
import styles from "./staff.module.css";
import { useAuth } from "../../../lib/auth-context";
import { Confirm } from "../../system/access/shared";

function formErrorKey(field: keyof StaffFormValues) {
  if (field === "email") return "administration.staff.validation.email" as const;
  if (field === "displayName") return "administration.staff.validation.displayName" as const;
  if (field === "roleId") return "administration.staff.validation.role" as const;
  return "administration.staff.validation.password" as const;
}

export function StaffDialog({
  isLoading,
  loadError,
  mode,
  onClose,
  onSave,
  open,
  roleOptions,
  staff
}: Readonly<{
  isLoading: boolean;
  loadError: string | null;
  mode: "create" | "edit";
  onClose: () => void;
  onSave: (input: CreateStaffInput | UpdateStaffInput) => Promise<void>;
  open: boolean;
  roleOptions: AdminRoleSummary[];
  staff: AdminStaff | null;
}>) {
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const isEdit = mode === "edit";
  const { api } = useAuth();
  const [invites, allowInvites] = useState(false);
  const [resend, setResend] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    let active = true;
    allowInvites(false);
    setSent(false);
    if (open && (!isEdit || staff?.status === "DISABLED")) {
      const suffix = isEdit && staff ? "/" + encodeURIComponent(staff.id) : "";
      void api.get<{ enabled: boolean }>("/system/email/invitations" + suffix).then(
        (result) => {
          if (active) allowInvites(result.enabled);
        },
        () => {}
      );
    }
    return () => {
      active = false;
    };
  }, [api, isEdit, open, staff]);
  const {
    clearErrors,
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError
  } = useForm<StaffFormValues>({ defaultValues: createStaffFormValues(staff) });

  useEffect(() => {
    reset(createStaffFormValues(staff));
    setConfirmDiscard(false);
  }, [open, reset, staff]);

  const submit = handleSubmit(async (values) => {
    clearErrors();
    if (isEdit && !staff) return;
    if (!isEdit && !invites && !values.temporaryPassword) {
      setError("temporaryPassword", { message: t("system.access.inviteUnavailable") });
      return;
    }
    let payload: CreateStaffInput | UpdateStaffInput;
    try {
      payload = buildStaffMutation(values, isEdit ? staff : null);
    } catch (reason) {
      if (reason instanceof ZodError) {
        for (const issue of reason.issues) {
          const field = issue.path[0] as keyof StaffFormValues | undefined;
          if (field) setError(field, { message: t(formErrorKey(field)), type: "validate" });
        }
        return;
      }
      throw reason;
    }

    try {
      await onSave(payload);
      reset(createStaffFormValues(null));
    } catch (reason) {
      setError("root.server", {
        message: localizeAdminError(reason, i18n, "administration.staff.errors.save"),
        type: "server"
      });
    }
  });

  if (resend && staff)
    return (
      <Confirm
        title={t("system.access.resend")}
        close={() => setResend(false)}
        submit={async (proof) => {
          await api.post("/system/email/invitations/" + encodeURIComponent(staff.id), {
            version: staff.version,
            ...proof
          });
          setSent(true);
        }}
      />
    );
  if (confirmDiscard) {
    return (
      <ConfirmationDialog
        confirmLabel={t("administration.staff.discard.confirm")}
        description={t("administration.staff.discard.description")}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={onClose}
        title={t("administration.staff.discard.title")}
      />
    );
  }

  const title = isEdit
    ? t("administration.staff.dialog.editTitle")
    : t("administration.staff.dialog.createTitle");
  const description = isEdit
    ? t("administration.staff.dialog.editDescription")
    : t("administration.staff.dialog.createDescription");
  const requestCancel = () => {
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  };

  return (
    <AdminDialog
      description={description}
      footer={
        <>
          <Button disabled={isSubmitting} onClick={requestCancel} type="button" variant="secondary">
            {t("common.actions.cancel")}
          </Button>
          <Button
            disabled={isSubmitting || isLoading || Boolean(loadError) || (isEdit && !staff)}
            form="staff-form"
            type="submit"
          >
            {isSubmitting
              ? t("common.actions.working")
              : isEdit
                ? t("administration.staff.actions.save")
                : t("administration.staff.actions.create")}
          </Button>
        </>
      }
      isBusy={isSubmitting}
      isDirty={isDirty}
      onClose={onClose}
      onDiscardRequest={() => setConfirmDiscard(true)}
      open={open}
      size="large"
      title={title}
    >
      {isLoading || (isEdit && !staff) ? (
        <div className={styles.dialogState}>{t("administration.staff.dialog.loading")}</div>
      ) : loadError ? (
        <div className={styles.dialogState}>
          <ErrorState message={loadError} />
        </div>
      ) : (
        <form className={styles.form} id="staff-form" noValidate onSubmit={submit}>
          {errors.root?.server?.message ? (
            <ErrorState message={errors.root.server.message} />
          ) : null}
          <div className={styles.formGrid}>
            <Field
              error={errors.displayName?.message}
              label={t("administration.staff.displayName")}
            >
              <TextInput autoComplete="name" data-dialog-autofocus {...register("displayName")} />
            </Field>
            <Field error={errors.email?.message} label={t("administration.staff.email")}>
              <TextInput autoComplete="email" dir="ltr" inputMode="email" {...register("email")} />
            </Field>
            <Field
              className={styles.fullWidth}
              error={errors.roleId?.message}
              label={t("administration.staff.role")}
            >
              <SelectInput
                {...register("roleId", { required: t("administration.staff.validation.role") })}
              >
                <option value="">{t("administration.staff.role.select")}</option>
                {roleOptions.map((role) => (
                  <option key={role.id} value={role.id}>
                    {locale === "ar" ? role.nameAr : role.nameEn}
                    {role.isSystem ? ` · ${t("administration.staff.role.system")}` : ""}
                  </option>
                ))}
              </SelectInput>
            </Field>
            {!isEdit ? (
              <Field
                className={styles.fullWidth}
                error={errors.temporaryPassword?.message}
                hint={t(invites ? "system.access.inviteHint" : "system.access.inviteUnavailable")}
                label={t("administration.staff.password")}
                htmlFor="temporary-password"
              >
                <PasswordInput
                  autoComplete="new-password"
                  dir="ltr"
                  id="temporary-password"
                  {...register("temporaryPassword")}
                />
              </Field>
            ) : null}
          </div>
          {!isEdit ? (
            <p className={styles.hint}>
              {t(invites ? "system.access.inviteHint" : "system.access.inviteUnavailable")}
            </p>
          ) : invites ? (
            <Button
              type="button"
              variant="secondary"
              disabled={isDirty || sent}
              onClick={() => setResend(true)}
            >
              {t(sent ? "system.access.invitationSent" : "system.access.resend")}
            </Button>
          ) : null}
        </form>
      )}
    </AdminDialog>
  );
}
