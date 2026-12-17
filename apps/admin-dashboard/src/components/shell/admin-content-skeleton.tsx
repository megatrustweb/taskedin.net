"use client";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import styles from "./admin-content-skeleton.module.css";
import { DashboardContentSkeleton } from "../dashboard/dashboard-content-skeleton";
import {
  BlockEditorSkeleton,
  PageCreateSkeleton,
  PageEditorSkeleton,
  TemplateCreateSkeleton,
  TemplateEditorSkeleton
} from "./admin-authoring-skeletons";
import { AdminListSkeleton, PreviewGridSkeleton, TableSkeleton } from "./admin-list-skeletons";
import {
  LoadingStatus,
  PageHeaderSkeleton,
  PanelHeading,
  Skeleton
} from "./admin-skeleton-primitives";
import shapes from "./admin-skeleton-primitives.module.css";
import type { AdminRouteSkeletonVariant } from "./admin-route-progress-core";

export type AdminContentSkeletonVariant = AdminRouteSkeletonVariant | "blocks-grid";

export type AdminResultSkeletonVariant = "table" | "blocks-grid";

export function shouldShowInitialAdminListSkeleton({
  hasLoaded,
  isLoading
}: Readonly<{ hasLoaded: boolean; isLoading: boolean }>): boolean {
  return isLoading && !hasLoaded;
}

export function AdminContentSkeleton({
  variant = "dashboard"
}: Readonly<{ variant?: AdminContentSkeletonVariant }>) {
  const { t } = useAdminI18n();
  if (variant === "dashboard") return <DashboardContentSkeleton />;

  return (
    <LoadingStatus className={styles.page} label={t(loadingLabelKey(variant))}>
      <div data-skeleton-variant={variant}>{renderVariant(variant)}</div>
    </LoadingStatus>
  );
}

export function AdminResultSkeleton({
  variant
}: Readonly<{ variant: AdminResultSkeletonVariant }>) {
  const { t } = useAdminI18n();
  return (
    <LoadingStatus className={styles.result} label={t("shell.loading.results")}>
      {variant === "blocks-grid" ? (
        <PreviewGridSkeleton region="blocks-preview-grid" />
      ) : (
        <TableSkeleton columnCount={8} region="results-table" />
      )}
    </LoadingStatus>
  );
}

function renderVariant(variant: Exclude<AdminContentSkeletonVariant, "dashboard">) {
  if (variant === "pages-list") return <AdminListSkeleton kind="pages" />;
  if (variant === "templates-list") return <AdminListSkeleton kind="templates" />;
  if (variant === "popups-list") return <AdminListSkeleton kind="popups" />;
  if (variant === "blocks-list") return <AdminListSkeleton kind="blocks" />;
  if (variant === "blocks-grid") return <AdminListSkeleton kind="blocks" view="grid" />;
  if (variant === "page-form") return <PageCreateSkeleton />;
  if (variant === "page-editor") return <PageEditorSkeleton />;
  if (variant === "template-form") return <TemplateCreateSkeleton />;
  if (variant === "template-editor") return <TemplateEditorSkeleton />;
  if (variant === "block-editor") return <BlockEditorSkeleton />;
  return <WorkspaceContentSkeleton />;
}

function loadingLabelKey(
  variant: Exclude<AdminContentSkeletonVariant, "dashboard">
): AdminMessageKey {
  const labels: Record<typeof variant, AdminMessageKey> = {
    "block-editor": "shell.loading.blockEditor",
    "blocks-grid": "shell.loading.blocksLibrary",
    "blocks-list": "shell.loading.blocksLibrary",
    "page-editor": "shell.loading.pageEditor",
    "page-form": "shell.loading.pageForm",
    "pages-list": "shell.loading.pages",
    "popups-list": "shell.loading.popups",
    "template-editor": "shell.loading.templateEditor",
    "template-form": "shell.loading.templateForm",
    "templates-list": "shell.loading.templates",
    workspace: "shell.loading.workspace"
  };
  return labels[variant];
}

function WorkspaceContentSkeleton() {
  return (
    <>
      <PageHeaderSkeleton actionCount={0} region="workspace-header" />
      <div aria-hidden="true" className={styles.workspace}>
        <section className={styles.workspacePrimary} data-skeleton-region="workspace-primary">
          <PanelHeading delay={30} />
          <div className={styles.workspaceFields}>
            {[0, 1, 2].map((index) => (
              <div className={styles.workspaceField} key={index}>
                <Skeleton className={shapes.lineXs} delay={80 + index * 40} />
                <Skeleton className={shapes.control} delay={110 + index * 40} />
              </div>
            ))}
          </div>
        </section>
        <aside className={styles.workspaceSidebar} data-skeleton-region="workspace-sidebar">
          <PanelHeading delay={70} />
          <Skeleton className={styles.workspacePreview} delay={130} />
          <Skeleton className={shapes.lineMd} delay={180} />
          <Skeleton className={shapes.lineSm} delay={220} />
        </aside>
        <section className={styles.workspaceSecondary} data-skeleton-region="workspace-secondary">
          <PanelHeading delay={110} />
          <div className={styles.workspaceRows}>
            {[0, 1, 2].map((index) => (
              <div className={styles.workspaceRow} key={index}>
                <Skeleton className={shapes.icon} delay={150 + index * 35} />
                <Skeleton className={shapes.lineMd} delay={180 + index * 35} />
                <Skeleton className={shapes.lineSm} delay={210 + index * 35} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
