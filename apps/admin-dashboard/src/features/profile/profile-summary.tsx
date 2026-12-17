"use client";

import {
  getStaffInitials,
  isPermissionKey,
  permissionCatalogue,
  permissionModules,
  type AuthenticatedStaff,
  type PermissionKey
} from "@taskedin/shared-types-validation";

import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import {
  adminDomainLabelKeys,
  formatAdminDomainLabel,
  type AdminDomainLabel
} from "../../i18n/domain-labels";
import styles from "./profile.module.css";

function permissionLabel(key: PermissionKey, i18n: ReturnType<typeof useAdminI18n>) {
  const domainKey = `permission.${key}`;
  return domainKey in adminDomainLabelKeys
    ? formatAdminDomainLabel(domainKey as AdminDomainLabel, i18n)
    : key;
}

export function ProfileSummary({ staff }: Readonly<{ staff: AuthenticatedStaff }>) {
  const i18n = useAdminI18n();
  const { locale, t } = i18n;
  const statusKey = `status.${staff.status}`;
  const knownPermissions = staff.permissions.filter(isPermissionKey);
  const unknownPermissions = staff.permissions.filter((key) => !isPermissionKey(key));
  return (
    <>
      <section className={`panel ${styles.card}`}>
        <div className={styles.identityHero}>
          <div aria-hidden className={styles.avatar}>
            {getStaffInitials(staff)}
          </div>
          <div>
            <strong>
              <BidiIsolate kind="authored">{staff.displayName}</BidiIsolate>
            </strong>
            <span dir="ltr">{staff.email}</span>
          </div>
        </div>
        <dl className={styles.facts}>
          <div>
            <dt>{t("profile.status")}</dt>
            <dd>
              {statusKey in adminDomainLabelKeys
                ? formatAdminDomainLabel(statusKey as AdminDomainLabel, i18n)
                : staff.status}
            </dd>
          </div>
          <div>
            <dt>{t("profile.lastLogin")}</dt>
            <dd>{staff.lastLoginAt ? i18n.date(staff.lastLoginAt) : t("profile.notRecorded")}</dd>
          </div>
          <div>
            <dt>{t("profile.accountVersion")}</dt>
            <dd dir="ltr">{staff.version}</dd>
          </div>
        </dl>
      </section>
      <section className={`panel ${styles.card}`}>
        <header className={styles.cardHeader}>
          <div>
            <h2>{t("profile.rolesPermissions")}</h2>
            <p>{t("profile.access.description")}</p>
          </div>
        </header>
        <div className={styles.roleBadge}>
          {staff.roles.map((role) => (
            <Badge key={role.key} tone="green">
              <BidiIsolate kind="authored">
                {(locale === "ar" ? role.nameAr : role.nameEn) ??
                  role.nameEn ??
                  role.nameAr ??
                  role.key}
              </BidiIsolate>
            </Badge>
          ))}
        </div>
        <div className={styles.permissionModules}>
          {permissionModules.map((module) => {
            const items = permissionCatalogue.filter(
              ({ key, module: moduleKey }) =>
                moduleKey === module.key && knownPermissions.includes(key)
            );
            if (!items.length) return null;
            return (
              <section className={styles.permissionModule} key={module.key}>
                <h3>{t(`administration.roles.modules.${module.key}`)}</h3>
                <ul>
                  {items.map(({ key }) => (
                    <li key={key}>{permissionLabel(key, i18n)}</li>
                  ))}
                </ul>
              </section>
            );
          })}
          {unknownPermissions.length ? (
            <section className={styles.permissionModule}>
              <h3>{t("profile.access.other")}</h3>
              <ul>
                {unknownPermissions.map((key) => (
                  <li dir="ltr" key={key}>
                    {key}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
