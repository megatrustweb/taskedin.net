"use client";

import type { AdminPermissionCatalogue, PermissionKey } from "@taskedin/shared-types-validation";

import { useState } from "react";
import { TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  adminDomainLabelKeys,
  formatAdminDomainLabel,
  type AdminDomainLabel
} from "../../../i18n/domain-labels";
import { permissionRemovalImpact, toggleRolePermission } from "./role-form-state";
import styles from "./roles.module.css";

function permissionLabel(key: PermissionKey, i18n: ReturnType<typeof useAdminI18n>) {
  const domainKey = `permission.${key}`;
  return domainKey in adminDomainLabelKeys
    ? formatAdminDomainLabel(domainKey as AdminDomainLabel, i18n)
    : key;
}

export function PermissionImpactList({ keys }: Readonly<{ keys: PermissionKey[] }>) {
  const i18n = useAdminI18n();

  return (
    <ul className={styles.impactList}>
      {keys.map((key) => (
        <li key={key}>{permissionLabel(key, i18n)}</li>
      ))}
    </ul>
  );
}

export function RolePermissionMatrix({
  catalogue,
  grantable,
  disabled,
  onChange,
  onRemovalImpact,
  permissionKeys,
  superAdminLocked
}: Readonly<{
  catalogue: AdminPermissionCatalogue;
  grantable?: readonly string[];
  disabled: boolean;
  onChange: (next: PermissionKey[]) => void;
  onRemovalImpact: (impact: { next: PermissionKey[]; removed: PermissionKey[] }) => void;
  permissionKeys: PermissionKey[];
  superAdminLocked: boolean;
}>) {
  const i18n = useAdminI18n();
  const { number, t } = i18n;
  const [search, setSearch] = useState("");
  const needle = search.toLowerCase().trim();
  const matches = catalogue.modules
    .map((module) => {
      const label = t(`administration.roles.modules.${module.key}`);
      const visible = module.permissions.filter(
        ({ key }) =>
          (disabled || !grantable || grantable.includes(key)) &&
          [key, label, permissionLabel(key, i18n)].some((value) =>
            value.toLowerCase().includes(needle)
          )
      );
      return { ...module, visible };
    })
    .filter((module) => module.visible.length);

  return (
    <section aria-labelledby="role-permissions-title">
      <div className={styles.permissionHeader}>
        <h3 id="role-permissions-title">{t("administration.roles.permissions")}</h3>
        <span>
          {t("administration.roles.permissionSelected", {
            count: number(permissionKeys.length)
          })}
        </span>
      </div>
      {superAdminLocked ? (
        <p className={styles.muted}>{t("administration.roles.superAdminLocked")}</p>
      ) : null}
      <TextInput
        type="search"
        value={search}
        placeholder={t("administration.roles.findPermission")}
        aria-label={t("administration.roles.findPermission")}
        onChange={(event) => setSearch(event.target.value)}
      />
      {grantable && !disabled ? (
        <p className={styles.muted}>{t("administration.roles.noGrant")}</p>
      ) : null}
      {!matches.length ? <p role="status">{t("administration.roles.noPermissions")}</p> : null}
      <div className={styles.moduleGrid}>
        {matches.map((module) => (
          <section className={styles.module} key={module.key}>
            <div className={styles.moduleHeader}>
              <h4>{t(`administration.roles.modules.${module.key}`)}</h4>
              <span>
                {number(
                  module.permissions.filter(({ key }) => permissionKeys.includes(key)).length
                )}{" "}
                / {number(module.permissions.length)}
              </span>
            </div>
            <div className={styles.permissionList}>
              {module.visible.map((permission) => (
                <label className={styles.permissionOption} key={permission.key}>
                  <input
                    checked={permissionKeys.includes(permission.key)}
                    disabled={disabled}
                    onChange={(event) => {
                      if (event.target.checked) {
                        onChange(toggleRolePermission(permissionKeys, permission.key, true));
                        return;
                      }
                      const impact = permissionRemovalImpact(permissionKeys, permission.key);
                      if (impact.removed.length > 1) {
                        onRemovalImpact(impact);
                        return;
                      }
                      onChange(impact.next);
                    }}
                    type="checkbox"
                  />
                  <span>
                    <strong>{permissionLabel(permission.key, i18n)}</strong>
                    <small dir="ltr">{permission.key}</small>
                  </span>
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
