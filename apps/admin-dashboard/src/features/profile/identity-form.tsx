"use client";

import type { AuthenticatedStaff } from "@taskedin/shared-types-validation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ZodError } from "zod";

import { Button, ErrorState, Field, TextInput } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { buildProfileMutation } from "./profile-form-state";
import styles from "./profile.module.css";

export function IdentityForm({ staff }: Readonly<{ staff: AuthenticatedStaff }>) {
  const { api, refresh } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [feedback, setFeedback] = useState<string | null>(null);
  const {
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError
  } = useForm<{ displayName: string }>({ defaultValues: { displayName: staff.displayName } });
  const displayNameErrorId = errors.displayName ? "profile-displayName-error" : undefined;

  useEffect(() => reset({ displayName: staff.displayName }), [reset, staff.displayName]);

  const submit = handleSubmit(async ({ displayName }) => {
    setFeedback(null);
    try {
      const payload = buildProfileMutation(displayName, staff.version);
      await api.profile.updateProfile(payload);
      await refresh();
      setFeedback(t("profile.feedback.updated"));
    } catch (reason) {
      if (reason instanceof ZodError) {
        setError("displayName", { message: t("profile.validation.name"), type: "validate" });
        return;
      }
      setError("root.server", {
        message: localizeAdminError(reason, i18n, "profile.errors.update"),
        type: "server"
      });
    }
  });

  return (
    <section className={`panel ${styles.card}`}>
      <header className={styles.cardHeader}>
        <div>
          <h2>{t("profile.personal.title")}</h2>
          <p>{t("profile.personal.description")}</p>
        </div>
      </header>
      {feedback ? (
        <div className={`notice ${styles.success}`} role="status">
          {feedback}
        </div>
      ) : null}
      <form className={styles.form} noValidate onSubmit={submit}>
        {errors.root?.server?.message ? <ErrorState message={errors.root.server.message} /> : null}
        <div className={styles.formGrid}>
          <Field
            error={errors.displayName?.message}
            errorId={displayNameErrorId}
            htmlFor="profile-displayName"
            label={t("profile.name")}
          >
            <TextInput
              aria-describedby={displayNameErrorId}
              aria-invalid={Boolean(errors.displayName) || undefined}
              autoComplete="name"
              id="profile-displayName"
              {...register("displayName")}
            />
          </Field>
          <Field label={t("profile.email")}>
            <TextInput
              aria-readonly
              className={styles.readOnly}
              dir="ltr"
              readOnly
              value={staff.email}
            />
          </Field>
        </div>
        <div className={styles.formActions}>
          <Button disabled={!isDirty || isSubmitting} type="submit">
            {isSubmitting ? t("common.actions.working") : t("profile.actions.save")}
          </Button>
        </div>
      </form>
    </section>
  );
}
