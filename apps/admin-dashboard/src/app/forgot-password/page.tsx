"use client";

import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { AdminApiClient } from "../../lib/api-client";
import { Button, Field, LocalizedAdminMessage, TextInput } from "../../components/ui";
import { AuthShell } from "../../components/auth/auth-shell";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

const schema = z.object({ email: z.string().email() });

// Request a staff password reset without revealing whether an account exists.
export default function ForgotPasswordPage() {
  const { t } = useAdminI18n();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = schema.safeParse({ email });
    if (!parsed.success) {
      setError(t("auth.login.validation.email"));
      return;
    }
    // Once the address is valid, both API outcomes share the same confirmation.
    try {
      setIsSubmitting(true);
      await new AdminApiClient().forgotPassword(parsed.data.email);
      setMessage(t("auth.forgotPassword.success"));
      setError(null);
    } catch {
      setMessage(t("auth.forgotPassword.success"));
      setError(null);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      description={t("auth.forgotPassword.description")}
      title={t("auth.forgotPassword.title")}
      titleId="forgot-password-title"
      variant="compact"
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
          <div className="auth-message auth-message--error" id="forgot-email-error" role="alert">
            <LocalizedAdminMessage message={error} />
          </div>
        ) : null}
        <Field htmlFor="forgot-email" label={t("auth.forgotPassword.email")}>
          <TextInput
            aria-describedby={error ? "forgot-email-error" : undefined}
            aria-invalid={Boolean(error)}
            autoComplete="email"
            dir="ltr"
            id="forgot-email"
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
          />
        </Field>
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? (
            <LoaderCircle aria-hidden className="auth-spinner" size={17} />
          ) : (
            <Mail aria-hidden size={17} />
          )}
          {t(isSubmitting ? "auth.forgotPassword.submitting" : "auth.forgotPassword.send")}
        </Button>
        <p className="auth-form__scope">{t("auth.forgotPassword.privacy")}</p>
        <Link className="auth-back-link" href="/login">
          <ArrowLeft aria-hidden className="directional-icon" size={16} />
          {t("auth.forgotPassword.back")}
        </Link>
      </form>
    </AuthShell>
  );
}
