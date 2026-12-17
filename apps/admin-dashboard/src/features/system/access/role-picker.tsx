"use client";

import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAccess, styles } from "./shared";

export type RoleCoverage = {
  id: string;
  nameEn: string;
  nameAr: string;
  total: number;
  missing: number;
};
type RolePickerProps = {
  roles: RoleCoverage[];
  value: string[];
  canRequireMfa: boolean;
  onChange: (next: string[]) => void;
};

export function RolePicker({ roles, value, canRequireMfa, onChange }: RolePickerProps) {
  const { write, label, locale } = useAccess();
  const { t, number } = useAdminI18n();
  return (
    <fieldset className={styles.roles}>
      <legend>{label("roleMfa")}</legend>
      <p>{label("roleHint")}</p>
      {write && !canRequireMfa ? <p>{label("roleStepUp")}</p> : null}
      <div className={styles.roleList}>
        {roles.map((role) => {
          const checked = value.includes(role.id);
          const pending = role.missing > 0;
          return (
            <label key={role.id} className={styles.roleChoice}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!write || !canRequireMfa || (!checked && pending)}
                onChange={(e) =>
                  onChange(
                    e.target.checked ? [...value, role.id] : value.filter((id) => id !== role.id)
                  )
                }
              />
              <span>
                <bdi>{locale === "ar" ? role.nameAr : role.nameEn}</bdi>
                <small>
                  {t("system.access.roleCount", {
                    enrolled: number(role.total - role.missing),
                    total: number(role.total)
                  })}
                </small>
                {pending ? (
                  <small>{t("system.access.rolePending", { missing: number(role.missing) })}</small>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
