"use client";

import { useEffect, useState } from "react";
import { AdminDialog } from "../../components/admin-dialog";
import { Button, ErrorState } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import type { PricingModuleUsage } from "../../lib/types";
import { localizedName, type PricingTableRow } from "./pricing-table-state";
import { catalog, type PricingKind } from "./use-pricing-data";

function ModuleUsage({ usage }: Readonly<{ usage: PricingModuleUsage }>) {
  const { locale, t } = useAdminI18n();
  if (!usage.plans.length && !usage.blocks.length) return null;
  return (
    <>
      <p>{t("pricing.delete.linked")}</p>
      <ul>
        {usage.plans.map((plan) => (
          <li key={plan.id}>
            {t("pricing.delete.planLabel")} · <bdi>{localizedName(plan, locale)}</bdi>
          </li>
        ))}
        {usage.blocks.map((block) => (
          <li key={`${block.kind}-${block.id}`}>
            {t(`pricing.delete.${block.kind}`)}{" "}
            {localizedName(block, locale) && <bdi>· {localizedName(block, locale)}</bdi>}
          </li>
        ))}
      </ul>
    </>
  );
}

export function PricingDeleteDialog({
  item,
  kind,
  onClose,
  onDeleted
}: Readonly<{
  item: Pick<PricingTableRow, "id" | "nameAr" | "nameEn" | "updatedAt">;
  kind: PricingKind;
  onClose: () => void;
  onDeleted: () => void;
}>) {
  const { locale, t } = useAdminI18n();
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<
    "pricing.errors.stale" | "pricing.errors.delete" | "pricing.delete.changed" | null
  >(null);
  const [usage, setUsage] = useState<PricingModuleUsage>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const blocked = error === "pricing.errors.stale" || (kind === "modules" && !usage?.usageVersion);
  useEffect(() => {
    if (kind !== "modules") return;
    let current = true;
    void api
      .pricingModuleUsage(item.id)
      .then((data) => {
        if (current) setUsage(data);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [api, item.id, kind, attempt]);

  async function remove() {
    if (busy || blocked) return;
    setBusy(true);
    setError(null);
    try {
      await api.deletePricingItem(
        catalog[kind].endpoint,
        item.id,
        item.updatedAt,
        usage?.usageVersion
      );
      onDeleted();
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.status === 409) {
        const body = cause.body;
        if (
          kind === "modules" &&
          body &&
          typeof body === "object" &&
          "code" in body &&
          body.code === "PRICING_MODULE_IN_USE"
        ) {
          setUsage(undefined);
          setError("pricing.delete.changed");
          setAttempt((n) => n + 1);
        } else setError("pricing.errors.stale");
      } else setError("pricing.errors.delete");
      setBusy(false);
    }
  }
  return (
    <AdminDialog
      open
      title={t("content.taxonomy.deleteNamed", { name: localizedName(item, locale) })}
      onClose={onClose}
      isBusy={busy}
      footer={
        <div className="actions">
          <Button
            data-dialog-autofocus
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={busy || blocked}
            onClick={() => void remove()}
          >
            {t(busy ? "common.actions.working" : "pricing.delete.confirm")}
          </Button>
        </div>
      }
    >
      <p>{t(kind === "modules" ? "pricing.delete.module" : "pricing.delete.plan")}</p>
      {error ? (
        <div role="alert">
          <ErrorState message={t(error)} />
        </div>
      ) : null}
      {kind === "modules" &&
        (usage ? (
          <ModuleUsage usage={usage} />
        ) : failed ? (
          <div role="alert">
            <ErrorState message={t("common.errors.loadFailed")} />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              {t("common.actions.retry")}
            </Button>
          </div>
        ) : (
          <p role="status">{t("pricing.delete.usageLoading")}</p>
        ))}
    </AdminDialog>
  );
}
