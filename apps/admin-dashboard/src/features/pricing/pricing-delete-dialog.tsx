"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminDialog } from "../../components/admin-dialog";
import { Button, ErrorState } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { localizedName, type PricingTableRow } from "./pricing-table-state";
import { catalog } from "./use-pricing-data";

type LinkedPlan = Pick<PricingTableRow, "id" | "nameAr" | "nameEn">;

function linkedPlans(body: unknown): LinkedPlan[] {
  if (!body || typeof body !== "object" || !("plans" in body) || !Array.isArray(body.plans))
    return [];
  return body.plans.filter(
    (item: unknown): item is LinkedPlan =>
      !!item &&
      typeof item === "object" &&
      "id" in item &&
      typeof item.id === "string" &&
      "nameAr" in item &&
      typeof item.nameAr === "string" &&
      "nameEn" in item &&
      typeof item.nameEn === "string"
  );
}

export function PricingDeleteDialog({
  item,
  kind,
  onClose,
  onDeleted
}: Readonly<{
  item: PricingTableRow;
  kind: "modules" | "comparison";
  onClose: () => void;
  onDeleted: () => void;
}>) {
  const { locale, t } = useAdminI18n();
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"pricing.errors.stale" | "pricing.errors.delete" | null>(null);
  const [plans, setPlans] = useState<LinkedPlan[]>(item.usage);
  const blocked = plans.length > 0;
  async function remove() {
    if (busy || blocked) return;
    setBusy(true);
    setError(null);
    try {
      await api.deletePricingItem(catalog[kind].endpoint, item.id, item.updatedAt);
      onDeleted();
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.status === 409) {
        const linked = linkedPlans(cause.body);
        if (linked.length) setPlans(linked);
        else setError("pricing.errors.stale");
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
            {t(blocked ? "common.actions.close" : "common.actions.cancel")}
          </Button>
          {!blocked ? (
            <Button type="button" variant="danger" disabled={busy} onClick={() => void remove()}>
              {t(busy ? "common.actions.working" : "common.actions.delete")}
            </Button>
          ) : null}
        </div>
      }
    >
      {blocked ? (
        <>
          <p>{t("pricing.delete.linked")}</p>
          <ul>
            {plans.map((plan) => (
              <li key={plan.id}>
                <Link href={`${catalog.plans.href}/${encodeURIComponent(plan.id)}`}>
                  {localizedName(plan, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>{t(kind === "modules" ? "pricing.delete.module" : "pricing.delete.comparison")}</p>
      )}
      {error ? (
        <div role="alert">
          <ErrorState message={t(error)} />
        </div>
      ) : null}
    </AdminDialog>
  );
}
