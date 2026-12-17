"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ZodError } from "zod";

import { GlobalTooltip } from "../../components/global-tooltip";
import { Button, ErrorState, Field, TextInput } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { buildPasswordMutation, type PasswordFormValues } from "./profile-form-state";
import styles from "./profile.module.css";

type PasswordField = keyof PasswordFormValues;

export function PasswordForm() {
  const { api, refresh } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [visible, setVisible] = useState<Set<PasswordField>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError
  } = useForm<PasswordFormValues>({
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" }
  });

  const submit = handleSubmit(async (values) => {
    setFeedback(null);
    try {
      await api.profile.changePassword(buildPasswordMutation(values));
      reset();
      setVisible(new Set());
      await refresh();
      setFeedback(t("profile.feedback.passwordChanged"));
    } catch (reason) {
      if (reason instanceof ZodError) {
        for (const issue of reason.issues) {
          const field = issue.path[0] as PasswordField | undefined;
          if (!field) continue;
          const key =
            issue.message === "PASSWORD_CONFIRMATION_MISMATCH"
              ? "profile.validation.confirmMismatch"
              : issue.message === "PASSWORD_REUSE_FORBIDDEN"
                ? "profile.validation.passwordReuse"
                : field === "newPassword"
                  ? "profile.validation.newPassword"
                  : "profile.validation.required";
          setError(field, { message: t(key), type: "validate" });
        }
        return;
      }
      setError("root.server", {
        message: localizeAdminError(reason, i18n, "profile.errors.password"),
        type: "server"
      });
    }
  });

  const passwordField = (field: PasswordField, label: string, autoComplete: string) => {
    const isVisible = visible.has(field);
    const id = `profile-${field}`;
    const errorId = errors[field] ? `${id}-error` : undefined;
    const visibilityLabel = t(
      isVisible ? "profile.actions.hidePassword" : "profile.actions.showPassword"
    );
    return (
      <Field error={errors[field]?.message} errorId={errorId} htmlFor={id} label={label}>
        <div className={styles.passwordControl}>
          <TextInput
            aria-describedby={errorId}
            aria-invalid={Boolean(errors[field]) || undefined}
            autoComplete={autoComplete}
            dir="ltr"
            id={id}
            type={isVisible ? "text" : "password"}
            {...register(field)}
          />
          <GlobalTooltip content={visibilityLabel}>
            <button
              aria-label={visibilityLabel}
              aria-pressed={isVisible}
              className={styles.visibilityButton}
              onClick={() =>
                setVisible((current) => {
                  const next = new Set(current);
                  if (next.has(field)) next.delete(field);
                  else next.add(field);
                  return next;
                })
              }
              type="button"
            >
              {isVisible ? <EyeOff aria-hidden size={18} /> : <Eye aria-hidden size={18} />}
            </button>
          </GlobalTooltip>
        </div>
      </Field>
    );
  };

  return (
    <section className={`panel ${styles.card}`}>
      <header className={styles.cardHeader}>
        <div>
          <h2>{t("profile.security.title")}</h2>
          <p>{t("profile.security.description")}</p>
        </div>
      </header>
      {feedback ? (
        <div className={`notice ${styles.success}`} role="status">
          {feedback}
        </div>
      ) : null}
      <form className={styles.form} noValidate onSubmit={submit}>
        {errors.root?.server?.message ? <ErrorState message={errors.root.server.message} /> : null}
        {passwordField("currentPassword", t("profile.currentPassword"), "current-password")}
        <div className={styles.formGrid}>
          {passwordField("newPassword", t("profile.newPassword"), "new-password")}
          {passwordField("confirmPassword", t("profile.confirmPassword"), "new-password")}
        </div>
        <div className={styles.formActions}>
          <Button disabled={isSubmitting} type="submit">
            {isSubmitting ? t("common.actions.working") : t("profile.actions.changePassword")}
          </Button>
        </div>
      </form>
    </section>
  );
}
