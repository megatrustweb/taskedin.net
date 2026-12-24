"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PricingModuleDialog } from "./pricing-module-dialog";
import { Badge, Button, ErrorState, LinkButton, PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { pricingReadinessIssues } from "../../lib/pricing-helpers";
import { pricingColumns } from "./pricing-columns";
import { PricingDeleteDialog } from "./pricing-delete-dialog";
import { PricingTable } from "./pricing-table";
import { pricingRows, type PricingTableRow } from "./pricing-table-state";
import { catalog, usePricingData, type PricingKind } from "./use-pricing-data";

export function PricingList({
  kind,
  initialEditId
}: Readonly<{ kind: PricingKind; initialEditId?: string }>) {
  const i18n = useAdminI18n();
  const { t, number } = i18n;
  const { canRead, canWrite, canReadMedia, data, failed, retry, removeItem } = usePricingData(
    kind,
    false
  );
  const [deleting, setDeleting] = useState<PricingTableRow | null>(null);
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(initialEditId ?? null);
  const [notice, setNotice] = useState<
    | "pricing.delete.success"
    | "pricing.modules.feedback.created"
    | "pricing.modules.feedback.updated"
    | null
  >(null);
  const moduleItem = editing ? data?.modules.find((item) => item.id === editing) : undefined;
  function closeEditor() {
    setEditing(null);
    if (initialEditId) router.replace(catalog.modules.href, { scroll: false });
  }
  const issues = kind === "plans" && data ? pricingReadinessIssues(data.plans, i18n) : [];
  if (!canRead) return <ErrorState message={t("pricing.errors.access")} />;
  return (
    <div className="pages-manager">
      <PageHeading
        title={t(`pricing.${kind}.title`)}
        description={t(`pricing.${kind}.description`)}
        actions={
          canWrite && kind === "modules" ? (
            <Button
              type="button"
              disabled={!data}
              onClick={() => {
                setNotice(null);
                setEditing("");
              }}
            >
              <Plus aria-hidden size={18} />
              {t("pricing.modules.actions.new")}
            </Button>
          ) : canWrite ? (
            <LinkButton href={`${catalog[kind].href}/new`}>
              <Plus aria-hidden size={18} />
              {t(`pricing.${kind}.actions.new`)}
            </LinkButton>
          ) : undefined
        }
      />
      {notice ? (
        <div className="notice success" role="status">
          {t(notice)}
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
      {kind === "modules" && canWrite && editing !== null && data ? (
        editing && !moduleItem ? (
          <ErrorState message={t("common.errors.notFound")} />
        ) : (
          <PricingModuleDialog
            item={moduleItem}
            canReadMedia={canReadMedia}
            nextOrder={data.modules.reduce((n, item) => Math.max(n, item.ordering + 1), 0)}
            onClose={closeEditor}
            onSaved={() => {
              setNotice(
                moduleItem ? "pricing.modules.feedback.updated" : "pricing.modules.feedback.created"
              );
              closeEditor();
              retry();
            }}
          />
        )
      ) : null}
      <PricingTable
        kind={kind}
        items={data ? pricingRows(kind, data) : []}
        columns={pricingColumns(kind, data, i18n, canWrite ? setDeleting : undefined, (id) => {
          setNotice(null);
          setEditing(id);
        })}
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
      {deleting && canWrite ? (
        <PricingDeleteDialog
          item={deleting}
          kind={kind}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            removeItem(deleting.id);
            setDeleting(null);
            setNotice("pricing.delete.success");
          }}
        />
      ) : null}
    </div>
  );
}
