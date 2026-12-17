"use client";

import Image from "next/image";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

export function AuthShell({
  children,
  description,
  title,
  titleId,
  variant = "split"
}: Readonly<{
  children: ReactNode;
  description?: string;
  title: string;
  titleId: string;
  variant?: "compact" | "split";
}>) {
  const { t } = useAdminI18n();
  const isCompact = variant === "compact";

  return (
    <main className={`auth-page${isCompact ? " auth-page--compact" : ""}`}>
      <section
        aria-labelledby={titleId}
        className={`auth-shell${isCompact ? " auth-shell--compact" : ""}`}
      >
        <div className="auth-shell__form-pane">
          <div className="auth-brand">
            <Image
              alt="Taskedin"
              height={50}
              priority
              src="/brand/taskedin-logo-land.png"
              width={183}
            />
          </div>

          <header className="auth-heading">
            <span className="auth-eyebrow">
              <LockKeyhole aria-hidden size={14} />
              {t("auth.shell.eyebrow")}
            </span>
            <h1 id={titleId}>{title}</h1>
            {description ? <p>{description}</p> : null}
          </header>

          {children}

          <p className="auth-assurance">
            <ShieldCheck aria-hidden size={15} />
            {t("auth.shell.assurance")}
          </p>
        </div>

        {isCompact ? null : (
          <div className="auth-shell__visual" aria-hidden="true">
            <span className="auth-orb auth-orb--one" />
            <span className="auth-orb auth-orb--two" />
            <span className="auth-orb auth-orb--three" />
            <div className="auth-visual-mark">
              <Image alt="" height={78} priority src="/brand/taskedin-favicon.png" width={78} />
            </div>
            <div className="auth-visual-card auth-visual-card--top">
              <span />
              <span />
              <span />
            </div>
            <div className="auth-visual-card auth-visual-card--bottom">
              <i />
              <span />
              <span />
            </div>
          </div>
        )}
      </section>
      <p className="auth-page__footer">{t("auth.shell.footer")}</p>
    </main>
  );
}
