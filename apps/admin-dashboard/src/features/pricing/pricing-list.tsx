"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ErrorState, LinkButton, PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { pricingReadinessIssues } from "../../lib/pricing-helpers";
import { pricingColumns } from "./pricing-columns";
import { PricingDeleteDialog } from "./pricing-delete-dialog";
import { PricingTable } from "./pricing-table";
import { pricingRows, type PricingTableRow } from "./pricing-table-state";
import { catalog, usePricingData, type PricingKind } from "./use-pricing-data";

export function PricingList({ kind }: Readonly<{ kind: PricingKind }>) {
  const i18n = useAdminI18n();
  const { t, number } = i18n;
  const { canRead, canWrite, data, failed, retry, removeItem } = usePricingData(kind, false);
  const [deleting, setDeleting] = useState<PricingTableRow | null>(null);
  const [deleted, setDeleted] = useState(false);
  const issues = kind === "plans" && data ? pricingReadinessIssues(data.plans, i18n) : [];
  const needsPlans = kind === "comparison" && data?.plans.length === 0;
  if (!canRead) return <ErrorState message={t("pricing.errors.access")} />;
  return (
    <div className="pages-manager">
      <PageHeading
        title={t(`pricing.${kind}.title`)}
        description={t(`pricing.${kind}.description`)}
        actions={
          canWrite && !needsPlans ? (
            <LinkButton href={`${catalog[kind].href}/new`}>
              <Plus aria-hidden size={18} />
              {t(`pricing.${kind}.actions.new`)}
            </LinkButton>
          ) : undefined
        }
      />
      {deleted ? (
        <div className="notice success" role="status">
          {t("pricing.delete.success")}
        </div>
      ) : null}
      {failed ? (
        <div className="stack">
          <ErrorState message={t("common.errors.loadFailed")} />
          <div>
            <Button type="button" onClick={retry} variant="secondary">
              {t("common.actions.retry")}
            </Button>
          </div>
        </div>
      ) : null}
      {needsPlans ? <ErrorState message={t("pricing.comparison.emptyPlans.description")} /> : null}
      <PricingTable
        kind={kind}
        items={data ? pricingRows(kind, data) : []}
        columns={pricingColumns(kind, data, i18n, canWrite ? setDeleting : undefined)}
        isLoading={!failed && !data}
      />
      {issues.length ? (
        <section className="panel pricing-readiness">
          <div className="row between">
            <h2>{t("pricing.plans.readiness.title")}</h2>
            <Badge tone="orange">
              {t("pricing.plans.readiness.issueCount", { count: number(issues.length) })}
            </Badge>
          </div>
          <ul className="pricing-readiness__issues">
            {issues.map((issue, index) => (
              <li key={index}>{issue}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {deleting && canWrite && kind !== "plans" ? (
        <PricingDeleteDialog
          item={deleting}
          kind={kind}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            removeItem(deleting.id);
            setDeleting(null);
            setDeleted(true);
          }}
        />
      ) : null}
    </div>
  );
}
