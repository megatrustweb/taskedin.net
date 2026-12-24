"use client";

import { quoteTransitions, type QuoteStage } from "@taskedin/shared-types-validation";
import { useEffect, useState } from "react";
import { RepeatInfo } from "../odoo/repeat-info";
import { DetailField as Detail } from "../../components/admin/detail-field";
import { AdminDialog } from "../../components/admin-dialog";
import { odooStatusDomainLabel } from "../../components/admin/workflow-status";
import { BilingualTableTitle } from "../../components/pages/bilingual-table-cells";
import {
  Badge,
  Button,
  ErrorState,
  Field,
  LinkButton,
  LoadingState,
  PageHeading,
  SelectInput
} from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { quotePath, readQuote, updateQuote, type QuoteRecord } from "./quotes";

export function QuoteDetail({ id }: Readonly<{ id: string }>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t, locale, number, date } = i18n;
  const [item, setItem] = useState<QuoteRecord>();
  const [next, setNext] = useState<QuoteStage>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<
    "quotes.stale" | "forms.errors.loadDetail" | "forms.errors.updateStatus"
  >();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError(undefined);
    setSaved(false);
    void readQuote(api, id)
      .then((result) => {
        if (!disposed) {
          setItem(result);
          setNext(undefined);
        }
      })
      .catch(() => {
        if (!disposed) setError("forms.errors.loadDetail");
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [api, id, attempt]);
  async function changeStage() {
    if (!item || !next || busy) return;
    setBusy(true);
    setError(undefined);
    setSaved(false);
    try {
      setItem(await updateQuote(api, item, next));
      setNext(undefined);
      setSaved(true);
    } catch (e) {
      setError(
        e instanceof ApiClientError && e.status === 409
          ? "quotes.stale"
          : "forms.errors.updateStatus"
      );
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  if (loading) return <LoadingState label={t("forms.requestDetail.loading")} />;
  const missing = t("content.values.notProvided");
  const status = item && odooStatusDomainLabel(item.odooSyncStatus);
  const snapshot = item?.quoteSnapshot;
  return (
    <>
      <PageHeading
        title={t("quotes.details")}
        description={t("quotes.subtitle")}
        actions={
          <LinkButton variant="secondary" href={quotePath}>
            {t("pricing.back")}
          </LinkButton>
        }
      />
      {error ? (
        <div className="stack">
          <ErrorState message={t(error)} />
          <Button type="button" variant="secondary" onClick={() => setAttempt((x) => x + 1)}>
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : null}
      {saved ? (
        <div className="notice success" role="status">
          {t("quotes.success")}
        </div>
      ) : null}
      {item && item.id === id && snapshot ? (
        <>
          <section className="panel stack">
            <div className="row between">
              <h2>{t("quotes.requirements")}</h2>
              <Badge>{t(`quotes.${item.quoteStatus}`)}</Badge>
            </div>
            <div className="grid admin-detail-grid">
              <Detail label={t("quotes.plan")}>
                <BilingualTableTitle locale={locale} ar={snapshot.nameAr} en={snapshot.nameEn} />
              </Detail>
              <Detail label={t("quotes.size")}>{number(snapshot.teamSize)}</Detail>
              <Detail label={t("quotes.modules")}>
                {snapshot.modules.length ? (
                  <ul>
                    {snapshot.modules.map((m) => (
                      <li key={m.id}>{locale === "ar" ? m.nameAr : m.nameEn}</li>
                    ))}
                  </ul>
                ) : (
                  missing
                )}
              </Detail>
              <Detail label={t("forms.requestDetail.fields.message")}>
                <bdi className="admin-detail-value--multiline">{snapshot.message || missing}</bdi>
              </Detail>
            </div>
          </section>
          <section className="panel stack">
            <h2>{t("forms.requests.table.contact")}</h2>
            <div className="grid admin-detail-grid">
              <Detail label={t("forms.requestDetail.fields.fullName")}>
                <bdi>{item.fullName}</bdi>
              </Detail>
              <Detail label={t("forms.requestDetail.fields.company")}>
                <bdi>{item.companyName}</bdi>
              </Detail>
              <Detail label={t("forms.requestDetail.fields.email")}>
                <bdi dir="ltr">{item.email}</bdi>
              </Detail>
              <Detail label={t("forms.requestDetail.fields.phone")}>
                <bdi dir="ltr">{item.phone}</bdi>
              </Detail>
              <Detail label={t("forms.requestDetail.fields.location")}>{item.country}</Detail>
              <Detail label={t("quotes.reference")}>
                <bdi>{item.id}</bdi>
              </Detail>
              <Detail label={t("forms.requestDetail.fields.created")}>
                {date(item.createdAt, { dateStyle: "long", timeStyle: "short" })}
              </Detail>
              <Detail label={t("forms.requestDetail.fields.odoo")}>
                {item.odooSimulation && <Badge>{t("odoo.logs.simulation")}</Badge>}{" "}
                {status ? formatAdminDomainLabel(status, i18n) : missing}
                <RepeatInfo item={item} />
              </Detail>
              <Detail label={t("forms.requestDetail.fields.type")}>
                {locale === "ar" ? item.requestType.labelAr : item.requestType.labelEn}
              </Detail>
            </div>
          </section>
          {hasPermission(staff, "quotes.write") ? (
            <section className="panel stack">
              <Field label={t("quotes.stage")}>
                <SelectInput
                  value={next ?? item.quoteStatus}
                  onChange={(event) => {
                    setNext(event.target.value as QuoteStage);
                    setSaved(false);
                  }}
                  disabled={busy}
                >
                  {[item.quoteStatus, ...quoteTransitions[item.quoteStatus]].map((stage) => (
                    <option key={stage} value={stage}>
                      {t(`quotes.${stage}`)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <div>
                <Button
                  type="button"
                  onClick={() => setConfirm(true)}
                  disabled={busy || !next || next === item.quoteStatus || error === "quotes.stale"}
                >
                  {t("quotes.change")}
                </Button>
              </div>
            </section>
          ) : null}
          {next && confirm ? (
            <AdminDialog
              open
              title={t("quotes.confirm")}
              isBusy={busy}
              onClose={() => setConfirm(false)}
              footer={
                <>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    type="button"
                    onClick={() => setConfirm(false)}
                  >
                    {t("common.actions.cancel")}
                  </Button>
                  <Button type="button" disabled={busy} onClick={() => void changeStage()}>
                    {t("common.actions.save")}
                  </Button>
                </>
              }
            >
              <div className="row">
                <bdi>{item.companyName}</bdi>
                <Badge>{t(`quotes.${next}`)}</Badge>
              </div>
              <p>{t("quotes.confirmBody")}</p>
            </AdminDialog>
          ) : null}
        </>
      ) : null}
    </>
  );
}
