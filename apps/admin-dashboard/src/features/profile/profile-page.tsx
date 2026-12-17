"use client";

import { PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { IdentityForm } from "./identity-form";
import { PasswordForm } from "./password-form";
import { ProfileSummary } from "./profile-summary";
import { MfaPanel } from "../system/access/mfa";
import styles from "./profile.module.css";

export function ProfilePage() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  if (!staff) return null;
  return (
    <div className="pages-manager">
      <PageHeading description={t("profile.description")} title={t("profile.title")} />
      <div className={styles.layout}>
        <div className={styles.column}>
          <IdentityForm staff={staff} />
          <PasswordForm />
          <MfaPanel />
        </div>
        <aside className={styles.column}>
          <ProfileSummary staff={staff} />
        </aside>
      </div>
    </div>
  );
}
