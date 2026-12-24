"use client";
import { Fragment, useState } from "react";

import {
  allowedOdooOrigins,
  type ConnectionView,
  odooToken
} from "@taskedin/shared-types-validation";
import { Field, SelectInput, TextInput } from "../../components/ui";
import { PasswordInput } from "../../components/auth/password-input";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { styles } from "../system/access/shared";

export function validSite(origin: string) {
  return (
    origin.length <= 265 && allowedOdooOrigins({ ODOO_ALLOWED_ORIGINS: origin }).includes(origin)
  );
}

export function connectionInput(data: FormData, value: ConnectionView) {
  const tokens = data.has("tokens"),
    account = data.has("account");
  const get = (k: string) => String(data.get(k) ?? "");
  const origin = get("origin").trim(),
    database = get("database").trim();
  const login = account ? get("login").trim() : undefined;
  const same =
    value.origin === origin && value.database === database && (!account || value.login === login);
  const accessToken = get("accessToken"),
    refreshToken = get("refreshToken");
  const accountPassword = get("accountPassword"),
    appKey = get("appKey");
  const reuse = same && value.hasTokens && !value.rotating && !accessToken && !refreshToken;
  if (
    (!value.origins.includes(origin) &&
      (!value.customOriginAllowed || !validSite(origin) || !data.has("approveOrigin"))) ||
    !/^[-\w.]{1,128}$/.test(database) ||
    (!tokens && !account) ||
    (tokens &&
      !reuse &&
      (!odooToken.safeParse(accessToken).success || !odooToken.safeParse(refreshToken).success)) ||
    (account && (!login || (!(same && value.hasLogin) && (!accountPassword || !appKey.trim()))))
  )
    return;
  return {
    connection: {
      origin,
      database,
      ...(tokens && !reuse ? { accessToken, refreshToken } : {}),
      ...(account
        ? { login, ...(accountPassword ? { accountPassword } : {}), ...(appKey ? { appKey } : {}) }
        : {})
    },
    removeTokens: !tokens,
    removeLogin: !account
  };
}

export function ConnectionInputs({ value }: { value: ConnectionView }) {
  const { t } = useAdminI18n();
  const [choice, setChoice] = useState(
    value.origin
      ? value.origins.includes(value.origin)
        ? value.origin
        : ""
      : (value.origins[0] ?? "")
  );
  const [custom, setCustom] = useState(choice ? "" : (value.origin ?? ""));
  const editingSite = value.customOriginAllowed && choice === "";
  const origin = editingSite ? custom.trim() : choice;
  const [tokens, setTokens] = useState(value.hasTokens || !value.hasLogin);
  const [account, setAccount] = useState(value.hasLogin);
  function secret(name: "appKey" | "accountPassword" | "accessToken" | "refreshToken") {
    return (
      <Field label={t(`connection.${name}`)} htmlFor={"odoo-" + name}>
        <PasswordInput
          id={"odoo-" + name}
          name={name}
          maxLength={name === "accountPassword" ? 1024 : 8192}
          autoComplete="new-password"
        />
      </Field>
    );
  }
  return (
    <>
      <Field label={t("connection.server")}>
        <SelectInput
          name={editingSite ? undefined : "origin"}
          required={!editingSite}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          dir="ltr"
        >
          {!value.customOriginAllowed && !choice && (
            <option value="" disabled>
              {t("connection.select")}
            </option>
          )}
          {value.origins.map((origin) => (
            <option key={origin} value={origin}>
              {origin}
            </option>
          ))}
          {value.customOriginAllowed && <option value="">{t("connection.custom")}</option>}
        </SelectInput>
      </Field>
      {editingSite && (
        <>
          <Field
            label={t("connection.newOrigin")}
            hint={t("connection.format")}
            error={origin && !validSite(origin) ? t("connection.format") : undefined}
            errorId="odoo-origin-error"
          >
            <TextInput
              name="origin"
              value={custom}
              type="url"
              dir="ltr"
              autoComplete="off"
              maxLength={265}
              required
              onChange={(event) => setCustom(event.target.value)}
              aria-invalid={Boolean(origin && !validSite(origin))}
              aria-describedby={origin && !validSite(origin) ? "odoo-origin-error" : undefined}
            />
          </Field>
          <label key={origin} className={styles.roleChoice}>
            <input name="approveOrigin" type="checkbox" required />
            <span>{t("connection.approve")}</span>
          </label>
        </>
      )}
      <Fragment key={origin}>
        <Field label={t("connection.database")}>
          <TextInput
            dir="ltr"
            name="database"
            defaultValue={origin === value.origin ? value.database : ""}
            required
            maxLength={128}
            autoComplete="off"
          />
        </Field>
        <p className={styles.hint}>
          {t(value.origin && value.origin === origin ? "connection.keep" : "connection.fresh")}
        </p>
        <fieldset className={styles.roles}>
          <legend>
            <label className={styles.roleChoice}>
              <input
                type="checkbox"
                name="tokens"
                checked={tokens}
                onChange={(e) => setTokens(e.target.checked)}
              />
              {t("connection.tokens")}
            </label>
          </legend>
          {tokens && (
            <>
              {secret("accessToken")}
              {secret("refreshToken")}
            </>
          )}
        </fieldset>
        <fieldset className={styles.roles}>
          <legend>
            <label className={styles.roleChoice}>
              <input
                type="checkbox"
                name="account"
                checked={account}
                onChange={(e) => setAccount(e.target.checked)}
              />
              {t("connection.account")}
            </label>
          </legend>
          {account && (
            <>
              <Field label={t("connection.login")}>
                <TextInput
                  name="login"
                  dir="ltr"
                  required
                  maxLength={254}
                  defaultValue={origin === value.origin ? value.login : ""}
                  autoComplete="off"
                />
              </Field>
              {secret("accountPassword")}
              {secret("appKey")}
            </>
          )}
        </fieldset>
      </Fragment>
    </>
  );
}
