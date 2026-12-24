import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { RepeatMetadata } from "../../lib/types";
import styles from "./odoo-logs-table.module.css";

export function RepeatInfo({ item }: Readonly<{ item: RepeatMetadata }>) {
  const { t, number, date } = useOptionalAdminI18n();
  if (!item.repeatCount || item.repeatCount < 1) return null;
  return (
    <small className={styles.cell}>
      <span>
        {t("odoo.logs.repeats")} · {number(item.repeatCount)}
      </span>
      {item.lastRepeatAt && (
        <span>
          {t("odoo.logs.lastRepeat")}{" "}
          <time dateTime={item.lastRepeatAt}>
            {date(item.lastRepeatAt, { dateStyle: "medium", timeStyle: "short" })}
          </time>
        </span>
      )}
    </small>
  );
}
