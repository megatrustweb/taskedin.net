"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ShieldCheck } from "lucide-react";
import { AdminDialog } from "../../../components/admin-dialog";
import { Button, ErrorState } from "../../../components/ui";
import { VerificationCode } from "../../../components/auth/verification-code";
import { ApiClientError } from "../../../lib/api-client";
import { Confirm, Flag, Panel, useAccess, useRead, styles } from "./shared";

export function MfaPanel({ onChange }: { onChange?: () => void } = {}) {
  const { api, label, errorMessage } = useAccess();
  const { value, state, refresh } = useRead<{
    enabled: boolean;
    remaining: number;
    required: boolean;
  }>("/auth/mfa");
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [verify, setVerify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = label(value?.enabled ? "disable" : "start");
  return (
    <Panel
      title={
        <>
          <ShieldCheck size={19} />
          {label("twoFactor")}
        </>
      }
    >
      {state ?? (
        <>
          <p>{label("mfaHint")}</p>
          <div className={styles.row}>
            <Flag enabled={!!value?.enabled} />
            {value?.enabled ? (
              <span>
                {label("remaining")} · {value.remaining}
              </span>
            ) : null}
          </div>
          {value?.required && value.enabled ? (
            <p>{label("roleRequired")}</p>
          ) : (
            <div>
              <Button
                type="button"
                variant={value?.enabled ? "danger" : "secondary"}
                onClick={() => setVerify(true)}
              >
                {title}
              </Button>
            </div>
          )}
        </>
      )}
      {verify ? (
        <Confirm
          title={title}
          danger={value?.enabled}
          close={() => setVerify(false)}
          submit={async (proof) => {
            if (value?.enabled) {
              await api.post("/auth/mfa/disable", proof);
              refresh();
              onChange?.();
            } else {
              setError("");
              setSetup(await api.post("/auth/mfa/begin", proof));
            }
          }}
        />
      ) : null}
      {setup ? (
        <AdminDialog
          open
          isBusy={busy}
          title={label("start")}
          description={label("scan")}
          onClose={() => setSetup(null)}
        >
          <form
            className={styles.group}
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const code = String(new FormData(e.currentTarget).get("code"));
              setBusy(true);
              try {
                const result = await api.post<{ codes: string[] }>("/auth/mfa/confirm", { code });
                setCodes(result.codes);
                setSetup(null);
                refresh();
                onChange?.();
              } catch (reason) {
                if (reason instanceof ApiClientError && reason.status === 400)
                  setError(label("restart"));
                else if (
                  reason instanceof ApiClientError &&
                  (reason.body as { code?: string })?.code === "VERIFICATION_FAILED"
                )
                  setError(label("otpInvalid"));
                else setError(errorMessage(reason));
              } finally {
                setBusy(false);
              }
            }}
          >
            <ol className={styles.instructions}>
              <li>{label("stepApp")}</li>
              <li>{label("stepScan")}</li>
              <li>{label("stepConfirm")}</li>
            </ol>
            <div className={styles.qr}>
              <QRCodeSVG size={206} value={setup.uri} marginSize={4} title={label("twoFactor")} />
              <span>{label("manualKey")}</span>
              <code dir="ltr">{setup.secret}</code>
            </div>
            <VerificationCode />
            {error ? <ErrorState message={error} /> : null}
            <Button type="submit" disabled={busy}>
              {label("confirmMfa")}
            </Button>
          </form>
        </AdminDialog>
      ) : null}
      {codes.length ? (
        <AdminDialog
          open
          title={label("codesTitle")}
          description={label("codesHint")}
          onClose={() => setCodes([])}
          footer={
            <Button type="button" onClick={() => setCodes([])}>
              {label("done")}
            </Button>
          }
        >
          <ul className={styles.codes}>
            {codes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </AdminDialog>
      ) : null}
    </Panel>
  );
}
