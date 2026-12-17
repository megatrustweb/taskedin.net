import { analyticsEventGroup } from "@taskedin/shared-types-validation";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { SiteSettings } from "../../lib/types";
import styles from "./general.module.css";
export function AnalyticsChoices({
  value,
  update
}: Readonly<{ value: SiteSettings; update: (patch: Partial<SiteSettings>) => void }>) {
  const { t } = useAdminI18n();
  return (
    <>
      <strong>{t("general.events")}</strong>
      {analyticsEventGroup.options.map((group) => {
        const events = value.analyticsEvents ?? analyticsEventGroup.options;
        return (
          <label key={group} className={styles.check}>
            <input
              type="checkbox"
              className="admin-table-checkbox"
              checked={events.includes(group)}
              onChange={(event) =>
                update({
                  analyticsEvents: event.target.checked
                    ? [...events, group]
                    : events.filter((item) => item !== group)
                })
              }
            />
            {t(`general.events.${group}`)}
          </label>
        );
      })}
      <small>{t("general.eventInfo")}</small>
    </>
  );
}
