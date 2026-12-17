"use client";

import Link from "next/link";
import { PasswordInput } from "../../components/auth/password-input";
import { ArrowLeft, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { resetPasswordSchema } from "./reset-password-schema";
import { AdminApiClient } from "../../lib/api-client";
import { Button, Field, LocalizedAdminMessage, TextInput } from "../../components/ui";
import { AuthShell } from "../../components/auth/auth-shell";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";

// Validate a staff reset token and matching passwords before requesting the change.
export default function ResetPasswordPage() {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Prefer the fragment, accept older query links and strip the token from browser history.
    const tokenValue =
      new URLSearchParams(window.location.hash.slice(1)).get("token") ??
      new URLSearchParams(window.location.search).get("token");
    if (tokenValue) {
      setToken(tokenValue);
      history.replaceState(history.state, "", window.location.pathname);
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = resetPasswordSchema.safeParse({ token, password, confirmPassword });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0];
      setError(
        field === "token"
          ? t("auth.resetPassword.validation.token")
          : issue?.code === "custom"
            ? t("auth.resetPassword.validation.match")
            : field === "password" || field === "confirmPassword"
              ? t("auth.resetPassword.validation.passwordLength")
              : t("auth.resetPassword.validation.fields")
      );
      return;
    }
    try {
      setIsSubmitting(true);
      await new AdminApiClient().resetPassword(parsed.data.token, parsed.data.password);
      setMessage(t("auth.resetPassword.complete"));
      setError(null);
    } catch (resetError) {
      setError(localizeAdminError(resetError, i18n, "auth.resetPassword.unable"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      description={t("auth.resetPassword.description")}
      title={t("auth.resetPassword.title")}
      titleId="reset-password-title"
    >
      <form
        aria-busy={isSubmitting}
        className="auth-form stack"
        onSubmit={(event) => void submit(event)}
      >
        {message ? (
          <div className="auth-message auth-message--success" role="status">
            <LocalizedAdminMessage message={message} />
          </div>
        ) : null}
        {error ? (
          <div className="auth-message auth-message--error" id="reset-password-error" role="alert">
            <LocalizedAdminMessage message={error} />
          </div>
        ) : null}
        <Field htmlFor="reset-token" label={t("auth.resetPassword.resetToken")}>
          <TextInput
            aria-describedby={error ? "reset-password-error" : undefined}
            aria-invalid={Boolean(error)}
            autoComplete="off"
            dir="ltr"
            id="reset-token"
            onChange={(event) => setToken(event.target.value)}
            value={token}
          />
        </Field>
        <Field htmlFor="reset-password" label={t("auth.resetPassword.newPassword")}>
          <PasswordInput
            aria-describedby={error ? "reset-password-error" : undefined}
            aria-invalid={Boolean(error)}
            autoComplete="new-password"
            dir="ltr"
            id="reset-password"
            onChange={(event) => setPassword(event.target.value)}
            value={password}
          />
        </Field>
        <Field
          htmlFor="reset-password-confirmation"
          label={t("auth.resetPassword.confirmPassword")}
        >
          <PasswordInput
            aria-describedby={error ? "reset-password-error" : undefined}
            aria-invalid={Boolean(error)}
            autoComplete="new-password"
            dir="ltr"
            id="reset-password-confirmation"
            onChange={(event) => setConfirmPassword(event.target.value)}
            value={confirmPassword}
          />
        </Field>
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? (
            <LoaderCircle aria-hidden className="auth-spinner" size={17} />
          ) : (
            <KeyRound aria-hidden size={17} />
          )}
          {t(isSubmitting ? "auth.resetPassword.saving" : "auth.resetPassword.reset")}
        </Button>
        <p className="auth-form__scope">{t("auth.resetPassword.scope")}</p>
        <Link className="auth-back-link" href="/login">
          <ArrowLeft aria-hidden className="directional-icon" size={16} />
          {t("auth.resetPassword.back")}
        </Link>
      </form>
    </AuthShell>
  );
}
