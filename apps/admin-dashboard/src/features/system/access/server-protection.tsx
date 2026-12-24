import { ShieldCheck } from "lucide-react";
import { Badge } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { Flag, Panel, useAccess } from "./shared";
import styles from "./server-protection.module.css";

export type ProtectionStatus = {
  policy: { accountAttempts: number | null; sourceAttempts: number | null };
  accountAttempts: number;
  sourceAttempts: number;
  accountWindow: number;
  sourceWindow: number;
  captcha: boolean;
  captchaMandated: boolean;
  captchaConfigured: boolean;
  secureCookies: boolean;
  protectedStaff: number;
  staff: number;
};

export function ServerProtection({ status }: { status: ProtectionStatus }) {
  const { label } = useAccess();
  const { t, number } = useAdminI18n();
  const duration = (seconds: number) =>
    number(seconds % 60 === 0 ? seconds / 60 : seconds, {
      style: "unit",
      unit: seconds % 60 === 0 ? "minute" : "second",
      unitDisplay: "long"
    });
  const required = status.captchaMandated || status.captcha;
  const unavailable = required && !status.captchaConfigured;
  return (
    <Panel
      title={
        <>
          <ShieldCheck size={18} aria-hidden />
          {label("controls")}
        </>
      }
    >
      <p>{label("controlsHint")}</p>
      <dl className={styles.controls}>
        <div>
          <dt>{label("staffMfa")}</dt>
          <dd>
            {t("system.access.roleCount", {
              enrolled: number(status.protectedStaff),
              total: number(status.staff)
            })}
          </dd>
        </div>
        <div>
          <dt>{label("captcha")}</dt>
          <dd>
            {unavailable ? (
              <Badge tone="orange">{label("captchaUnavailable")}</Badge>
            ) : (
              <Flag enabled={required}>
                {label(required ? "captchaActive" : status.captchaConfigured ? "no" : "disabled")}
              </Flag>
            )}
          </dd>
          <dd className={styles.note}>
            {label(
              unavailable
                ? "captchaLost"
                : status.captchaMandated
                  ? "captchaMandated"
                  : "captchaForms"
            )}
          </dd>
        </div>
        <div>
          <dt>{label("secureCookies")}</dt>
          <dd>
            <Flag enabled={status.secureCookies} />
          </dd>
          <dd className={styles.note}>{label("cookieHint")}</dd>
        </div>
      </dl>
      <h3 className={styles.heading}>{label("limits")}</h3>
      <dl className={styles.controls}>
        <div>
          <dt>{label("accountAttempts")}</dt>
          <dd>{number(status.policy.accountAttempts ?? status.accountAttempts)}</dd>
          <dd className={styles.note}>
            {t("system.access.accountReset", { duration: duration(status.accountWindow) })}
          </dd>
        </div>
        <div>
          <dt>{label("sourceAttempts")}</dt>
          <dd>{number(status.policy.sourceAttempts ?? status.sourceAttempts)}</dd>
          <dd className={styles.note}>
            {t("system.access.sourceWindow", { duration: duration(status.sourceWindow) })}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
