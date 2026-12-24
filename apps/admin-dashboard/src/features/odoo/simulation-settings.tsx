import type { OdooSettingsView } from "@taskedin/shared-types-validation";
import { BidiIsolate } from "../../components/bidi-isolate";
import { Badge, Button } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./odoo.module.css";

export function SimulationSettings({
  saved,
  testAllowed,
  testing,
  simulate,
  receipt
}: Readonly<{
  saved: OdooSettingsView;
  testAllowed: boolean;
  testing: boolean;
  simulate: () => Promise<void>;
  receipt?: { queued: boolean; logId: string };
}>) {
  const { t } = useAdminI18n();
  return (
    <section className={`panel ${styles.section}`}>
      <h2>{t("odoo.settings.test")}</h2>
      <p>{t("odoo.settings.testHint")}</p>
      {saved.routes[0] && (
        <div className="row">
          {t("odoo.settings.testRoute")}
          <Badge>{t(`odoo.settings.route.${saved.routes[0]}`)}</Badge>
        </div>
      )}
      <div className="actions">
        <Button
          type="button"
          variant="secondary"
          disabled={!testAllowed}
          onClick={() => void simulate()}
        >
          {t(testing ? "common.actions.working" : "odoo.settings.test")}
        </Button>
      </div>
      {receipt && (
        <div role="status" className={receipt.queued ? "notice success" : "notice"}>
          {t(receipt.queued ? "odoo.logs.feedback.queued" : "odoo.logs.feedback.pending")}
          <div>
            {t("odoo.logs.table.id")} <BidiIsolate kind="technical">{receipt.logId}</BidiIsolate>
          </div>
        </div>
      )}
    </section>
  );
}
