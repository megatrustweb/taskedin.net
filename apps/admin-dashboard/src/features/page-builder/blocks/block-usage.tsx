"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminDialog } from "../../../components/admin-dialog";
import { AdminTablePagination } from "../../../components/data-table/admin-data-table";
import { Badge, Button, EmptyState, ErrorState, LoadingState } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import {
  localizedBlockName,
  localizedTitle,
  pageBuilderStatusLabel,
  pagePurposeLabel,
  secondaryTitle
} from "../page-builder-localization";
import { pageEditorHref } from "../pages/editorial-paths";
import type { BlockSummary, BlockUsageKind, BlockUsageOwner, PaginatedResponse } from "../types";
import { blockPageSizes } from "./blocks-library-view";
import styles from "./block-catalog.module.css";

export type BlockUsageActions = Partial<Record<BlockUsageKind, (block: BlockSummary) => void>>;
interface BlockUsageTarget {
  block: BlockSummary;
  kind: BlockUsageKind;
}

export function useBlockUsage() {
  const { staff } = useAuth();
  const [usage, setUsage] = useState<BlockUsageTarget | null>(null);
  const usageActions: BlockUsageActions = {};
  if (hasPermission(staff, "pages.read"))
    usageActions.pages = (block) => setUsage({ block, kind: "pages" });
  if (hasPermission(staff, "templates.read"))
    usageActions.templates = (block) => setUsage({ block, kind: "templates" });
  const usageDialog =
    usage && usageActions[usage.kind] ? (
      <BlockUsageDialog
        key={`${usage.kind}:${usage.block.id}`}
        {...usage}
        onClose={() => setUsage(null)}
      />
    ) : null;
  return { usageActions, usageDialog };
}

export function BlockUsageCounts({
  block,
  actions
}: Readonly<{ block: BlockSummary; actions?: BlockUsageActions }>) {
  const { locale, plural, t } = useOptionalAdminI18n();
  const name = localizedBlockName(block, locale);
  return (
    <>
      {(["templates", "pages"] as const).map((kind) => {
        const pages = kind === "pages";
        const count = pages ? block.usage.pageCount : block.usage.templateCount;
        const label = plural(
          pages ? "pageBuilder.blocks.pageCount" : "pageBuilder.blocks.templateCount",
          count
        );
        const action = actions?.[kind];
        return action && count > 0 ? (
          <button
            aria-haspopup="dialog"
            aria-label={`${label} · ${t(pages ? "pageBuilder.blocks.usage.pages" : "pageBuilder.blocks.usage.templates", { name })}`}
            className={`taxonomy-usage-link ${styles.count}`}
            key={kind}
            onClick={() => action(block)}
            type="button"
          >
            {label}
          </button>
        ) : (
          <span key={kind}>{label}</span>
        );
      })}
    </>
  );
}

export function BlockUsageList({
  kind,
  owners
}: Readonly<{ kind: BlockUsageKind; owners: BlockUsageOwner[] }>) {
  const translator = useOptionalAdminI18n();
  const { locale, number, t } = translator;
  if (!owners.length) return <EmptyState title={t("pageBuilder.blocks.usage.empty")} />;
  return (
    <ul className={styles.owners}>
      {owners.map((owner) => (
        <li key={owner.id}>
          <div className={styles.owner}>
            <Link
              className="taxonomy-usage-link"
              href={kind === "pages" ? pageEditorHref(owner) : `/pages/templates/${owner.id}`}
            >
              {localizedTitle(owner, locale)}
            </Link>
            <small lang={locale === "ar" ? "en" : "ar"}>{secondaryTitle(owner, locale)}</small>
            <small>{pagePurposeLabel(owner.purpose, translator)}</small>
          </div>
          <Badge
            tone={owner.status === "ACTIVE" || owner.status === "PUBLISHED" ? "green" : "orange"}
          >
            {pageBuilderStatusLabel(owner.status, translator)}
          </Badge>
          <div className={styles.visibility}>
            <span>
              {t("pageBuilder.blocks.usage.visible")} {number(owner.active)}
            </span>
            <span>
              {t("pageBuilder.blocks.usage.hidden")} {number(owner.hidden)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function BlockUsageDialog({
  block,
  kind,
  onClose
}: Readonly<BlockUsageTarget & { onClose: () => void }>) {
  const { api } = useAuth();
  const { locale, t } = useOptionalAdminI18n();
  const [query, setQuery] = useState({ page: 1, pageSize: 10 });
  const [result, setResult] = useState<PaginatedResponse<BlockUsageOwner> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void api.pageBuilder
      .blockUsage(block.id, kind, query.page, query.pageSize)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [api, block.id, kind, query]);

  function load(page: number, pageSize = query.pageSize) {
    setResult(null);
    setFailed(false);
    setQuery({ page, pageSize });
  }
  return (
    <AdminDialog
      open
      onClose={onClose}
      size="large"
      title={t(
        kind === "pages" ? "pageBuilder.blocks.usage.pages" : "pageBuilder.blocks.usage.templates",
        { name: localizedBlockName(block, locale) }
      )}
    >
      {failed ? (
        <div className="stack">
          <ErrorState message={t("pageBuilder.blocks.usage.error")} />
          <Button onClick={() => load(query.page)} type="button">
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : result ? (
        <>
          <BlockUsageList owners={result.items} kind={kind} />
          {result.pagination.totalItems > blockPageSizes[0] ? (
            <AdminTablePagination
              pagination={result.pagination}
              pageSizeOptions={blockPageSizes}
              onPageChange={(page) => load(page)}
              onPageSizeChange={(size) => load(1, size)}
            />
          ) : null}
        </>
      ) : (
        <LoadingState />
      )}
    </AdminDialog>
  );
}
