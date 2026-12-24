"use client";

import { useState } from "react";
import type { OdooLogView } from "@taskedin/shared-types-validation";
import { Button, LinkButton } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { Confirm, Panel, styles } from "../system/access/shared";
import { LogOutcome } from "./log-outcome";
import { createTrialIntent } from "./trial-intent";
import { useOdooError } from "./use-odoo-error";

export function CrmTrial({ version, enabled }: Readonly<{ version: number; enabled: boolean }>) {
  const { t } = useAdminI18n();
  const { api, staff } = useAuth();
  const [intent] = useState(() => createTrialIntent(staff?.id ?? "", version));
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<OdooLogView>();
  const resolveError = useOdooError();
  const uncertain =
    result && (result.needsReview || result.status === "PENDING" || result.status === "RETRYING");
  return (
    <Panel title={t("odoo.logs.trial")}>
      <p>{t("connection.trialHint")}</p>
      {!enabled && <p className={styles.hint}>{t("connection.trialBlocked")}</p>}
      {result && <LogOutcome log={result} />}
      <div className={styles.row}>
        <Button
          variant="secondary"
          type="button"
          disabled={!enabled || uncertain}
          onClick={() => setConfirm(true)}
        >
          {t("connection.trial")}
        </Button>
        {result && (
          <LinkButton href="/forms/odoo" variant="secondary">
            {t("odoo.logs.title")}
          </LinkButton>
        )}
      </div>
      {confirm && enabled && (
        <Confirm
          title={t("connection.trial")}
          description={t("connection.trialHint")}
          close={() => setConfirm(false)}
          validate={(data) =>
            !data.has("confirmTrial")
              ? t("connection.trialAccept")
              : !globalThis.crypto?.randomUUID
                ? t("connection.trialUnavailable")
                : undefined
          }
          resolveError={(cause) =>
            cause instanceof ApiClientError && cause.status >= 400 && cause.status < 500
              ? resolveError(cause)
              : t("connection.trialUnknown")
          }
          submit={async (proof) => {
            if (!staff || uncertain) return;
            const row = await api.odoo.trial(version, intent.reference(), proof);
            intent.complete();
            setResult(row);
          }}
        >
          <label className={styles.roleChoice}>
            <input type="checkbox" required name="confirmTrial" />
            <span>{t("connection.trialAccept")}</span>
          </label>
        </Confirm>
      )}
    </Panel>
  );
}
