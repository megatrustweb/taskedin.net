import type { CSSProperties } from "react";

import styles from "./admin-list-skeletons.module.css";
import shapes from "./admin-skeleton-primitives.module.css";
import { PageHeaderSkeleton, Skeleton } from "./admin-skeleton-primitives";

type ListKind = "blocks" | "pages" | "popups" | "templates";

const listConfig = {
  blocks: { actionCount: 0, columnCount: 8, filterCount: 4 },
  pages: { actionCount: 1, columnCount: 8, filterCount: 4 },
  popups: { actionCount: 1, columnCount: 8, filterCount: 5 },
  templates: { actionCount: 1, columnCount: 8, filterCount: 4 }
} as const;

export function AdminListSkeleton({
  kind,
  view = "table"
}: Readonly<{ kind: ListKind; view?: "grid" | "table" }>) {
  const config = listConfig[kind];
  return (
    <>
      <PageHeaderSkeleton actionCount={config.actionCount} region={`${kind}-header`} />
      <div className={styles.contentStack}>
        <FilterBarSkeleton filterCount={config.filterCount} region={`${kind}-filter-bar`} />
        {view === "grid" ? (
          <PreviewGridSkeleton region={`${kind}-preview-grid`} />
        ) : (
          <TableSkeleton columnCount={config.columnCount} region={`${kind}-table`} />
        )}
        <PaginationSkeleton region={`${kind}-pagination`} />
      </div>
    </>
  );
}

export function FilterBarSkeleton({
  filterCount,
  region
}: Readonly<{ filterCount: number; region: string }>) {
  return (
    <section aria-hidden="true" className={styles.filters} data-skeleton-region={region}>
      <div className={styles.filterControls}>
        {Array.from({ length: filterCount }, (_, index) => (
          <Skeleton
            className={index === 0 ? shapes.controlWide : shapes.control}
            delay={40 + index * 45}
            key={index}
          />
        ))}
      </div>
      <div className={styles.filterActions}>
        <Skeleton className={shapes.iconButton} delay={210} />
        <Skeleton className={shapes.iconButton} delay={250} />
      </div>
    </section>
  );
}

export function PreviewGridSkeleton({ region }: Readonly<{ region: string }>) {
  return (
    <section aria-hidden="true" className={styles.previewGrid} data-skeleton-region={region}>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <article className={styles.previewGridCard} key={index}>
          <Skeleton className={styles.previewThumb} delay={index * 35} />
          <div className={styles.previewCardCopy}>
            <Skeleton className={shapes.lineMd} delay={80 + index * 35} />
            <Skeleton className={shapes.lineSm} delay={120 + index * 35} />
          </div>
          <Skeleton className={shapes.iconButton} delay={150 + index * 35} />
        </article>
      ))}
    </section>
  );
}

export function TableSkeleton({
  columnCount,
  region
}: Readonly<{ columnCount: number; region: string }>) {
  const columns = Array.from({ length: columnCount }, (_, index) => index);
  const gridStyle = {
    "--skeleton-table-columns": `28px minmax(180px, 1.6fr) repeat(${Math.max(
      1,
      columnCount - 3
    )}, minmax(82px, 1fr)) 52px`
  } as CSSProperties;
  return (
    <section aria-hidden="true" className={styles.panel} data-skeleton-region={region}>
      <div className={styles.tableHeader} style={gridStyle}>
        {columns.map((index) => (
          <Skeleton
            className={index === 0 ? shapes.checkbox : shapes.lineSm}
            delay={index * 25}
            key={index}
          />
        ))}
      </div>
      {[0, 1, 2, 3, 4, 5].map((rowIndex) => (
        <div className={styles.tableRow} key={rowIndex} style={gridStyle}>
          {columns.map((columnIndex) => (
            <Skeleton
              className={
                columnIndex === 0
                  ? shapes.checkbox
                  : columnIndex === columnCount - 1
                    ? shapes.iconButton
                    : columnIndex === 1
                      ? shapes.lineLgRow
                      : shapes.lineMd
              }
              delay={60 + rowIndex * 30 + columnIndex * 18}
              key={columnIndex}
            />
          ))}
        </div>
      ))}
    </section>
  );
}

function PaginationSkeleton({ region }: Readonly<{ region: string }>) {
  return (
    <div aria-hidden="true" className={styles.pagination} data-skeleton-region={region}>
      <div className={styles.paginationSummary}>
        <Skeleton className={shapes.controlCompact} delay={170} />
        <Skeleton className={shapes.lineSm} delay={190} />
      </div>
      <div className={styles.paginationActions}>
        <Skeleton className={shapes.lineSm} delay={210} />
        <Skeleton className={shapes.iconButton} delay={230} />
        <Skeleton className={shapes.iconButton} delay={250} />
      </div>
    </div>
  );
}
