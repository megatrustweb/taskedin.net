"use client";

import Link from "next/link";
import { VerificationCode } from "../../components/auth/verification-code";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle, LogIn } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { resolveNextPath } from "./resolve-next-path";
import { useAuth } from "../../lib/auth-context";
import { ApiClientError } from "../../lib/api-client";
import { Button, Field, LocalizedAdminMessage, TextInput } from "../../components/ui";
import { GlobalTooltip } from "../../components/global-tooltip";
import { AuthShell } from "../../components/auth/auth-shell";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeLoginError } from "../../i18n/admin-errors";
import { readLoginRetryAfterSeconds } from "../../lib/login-feedback";
import { loginRetryDeadline, loginRetrySecondsRemaining } from "./login-rate-limit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

// Handle staff sign-in, optional MFA and return navigation to a validated Admin path.
export default function LoginPage() {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
  const { isLoading, login, staff } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryDeadlineMs, setRetryDeadlineMs] = useState<number | null>(null);
  const [retryNowMs, setRetryNowMs] = useState(() => Date.now());

  const retrySecondsRemaining = loginRetrySecondsRemaining(retryDeadlineMs, retryNowMs);
  const isRateLimited = retrySecondsRemaining > 0;
  const visibleError = isRateLimited
    ? i18n.plural("auth.login.errors.retryCountdown", retrySecondsRemaining)
    : error;

  useEffect(() => {
    if (!isLoading && staff) router.replace(resolveNextPath());
  }, [isLoading, router, staff]);

  useEffect(() => {
    // Compute time remaining from the deadline so a background tab can catch up.
    if (retryDeadlineMs === null) return;
    const updateCountdown = () => {
      const nowMs = Date.now();
      setRetryNowMs(nowMs);
      if (loginRetrySecondsRemaining(retryDeadlineMs, nowMs) === 0) {
        setRetryDeadlineMs(null);
        setError(null);
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1_000);
    return () => window.clearInterval(timer);
  }, [retryDeadlineMs]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(
        field === "email"
          ? t("auth.login.validation.email")
          : field === "password"
            ? t("auth.login.validation.password")
            : t("auth.login.validation.credentials")
      );
      return;
    }
    try {
      setIsSubmitting(true);
      await login(parsed.data.email, parsed.data.password, rememberMe, code ?? undefined);
      router.replace(resolveNextPath());
    } catch (loginError) {
      if (
        loginError instanceof ApiClientError &&
        (loginError.body as { code?: string } | undefined)?.code === "MFA_REQUIRED"
      ) {
        // An empty code reveals the verification field. Editing either credential resets it.
        setCode("");
        setError(null);
        return;
      }
      const retryAfterSeconds = readLoginRetryAfterSeconds(loginError);
      if (retryAfterSeconds !== null) {
        const nowMs = Date.now();
        setRetryNowMs(nowMs);
        setRetryDeadlineMs(loginRetryDeadline(nowMs, retryAfterSeconds));
        setError(null);
      } else {
        setError(localizeLoginError(loginError, i18n));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell title={t("auth.login.title")} titleId="login-title">
      <form
        aria-busy={isSubmitting}
        className="auth-form stack"
        onSubmit={(event) => void submit(event)}
      >
        {visibleError ? (
          <div
            className="auth-message auth-message--error"
            id="login-error"
            role={isRateLimited ? "timer" : "alert"}
          >
            <LocalizedAdminMessage message={visibleError} />
          </div>
        ) : null}
        <Field htmlFor="login-email" label={t("auth.login.email")}>
          <TextInput
            autoComplete="email"
            dir="ltr"
            id="login-email"
            onChange={(event) => {
              setEmail(event.target.value);
              setCode(null);
              setError(null);
            }}
            aria-describedby={visibleError ? "login-error" : undefined}
            aria-invalid={Boolean(visibleError)}
            type="email"
            value={email}
          />
        </Field>
        <Field htmlFor="login-password" label={t("auth.login.password")}>
          <div className="password-input-control">
            <TextInput
              aria-describedby={visibleError ? "login-error" : undefined}
              aria-invalid={Boolean(visibleError)}
              autoComplete="current-password"
              id="login-password"
              onChange={(event) => {
                setPassword(event.target.value);
                setCode(null);
                setError(null);
              }}
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <GlobalTooltip
              content={t(showPassword ? "auth.login.hidePassword" : "auth.login.showPassword")}
            >
              <button
                aria-label={t(showPassword ? "auth.login.hidePassword" : "auth.login.showPassword")}
                aria-pressed={showPassword}
                className="password-visibility-button"
                onClick={() => setShowPassword((current) => !current)}
                type="button"
              >
                {showPassword ? <EyeOff aria-hidden size={18} /> : <Eye aria-hidden size={18} />}
              </button>
            </GlobalTooltip>
          </div>
        </Field>
        {code !== null ? (
          <VerificationCode id="login-code" recovery value={code} onChange={setCode} />
        ) : null}
        <div className="auth-options">
          <label className="auth-remember-option">
            <input
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              type="checkbox"
            />
            <span>{t("auth.login.rememberMe")}</span>
          </label>
          <Link className="auth-forgot-link" href="/forgot-password">
            {t("auth.login.forgotPassword")}
          </Link>
        </div>
        <Button className="auth-submit" disabled={isSubmitting || isRateLimited} type="submit">
          {isSubmitting ? (
            <LoaderCircle aria-hidden className="auth-spinner" size={17} />
          ) : (
            <LogIn aria-hidden className="directional-icon" size={17} />
          )}
          {t(isSubmitting ? "auth.login.signingIn" : "auth.login.signIn")}
        </Button>
      </form>
    </AuthShell>
  );
}
