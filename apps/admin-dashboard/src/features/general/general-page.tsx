"use client";
import Link from "next/link";
import { PermissionDenied } from "../../components/auth/permission-denied";
import { PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { generalTabs, type GeneralTab } from "./general-tabs";
import { GeneralEditor } from "./general-editor";
import { ExternalLinks } from "./external-links";
import styles from "./general.module.css";

export function GeneralPage({ tab }: Readonly<{ tab?: GeneralTab }>) {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  const tabs = generalTabs.filter((item) => hasPermission(staff, item.permission + ".read"));
  const current = tab ? tabs.find((item) => item.id === tab) : tabs[0];
  const canWrite = !!current && hasPermission(staff, current.permission + ".write");
  return (
    <div className={styles.page}>
      <PageHeading title={t("general.title")} />
      <nav aria-label={t("general.title")} className={styles.tabs}>
        {tabs.map(({ id, label, Icon }) => (
          <Link
            key={id}
            href={"/general/" + id}
            aria-current={current?.id === id ? "page" : undefined}
          >
            <Icon size={16} aria-hidden />
            {t(label)}
          </Link>
        ))}
      </nav>
      {!current ? (
        <PermissionDenied page />
      ) : current.id === "external-links" ? (
        <ExternalLinks canWrite={canWrite} />
      ) : (
        <GeneralEditor
          key={current.id}
          tab={current.id}
          title={t(current.label)}
          canWrite={canWrite}
        />
      )}
    </div>
  );
}
