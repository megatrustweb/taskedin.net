import type { CSSProperties, ReactNode } from "react";

import styles from "./admin-skeleton-primitives.module.css";

export function Skeleton({
  className,
  delay = 0
}: Readonly<{ className: string; delay?: number }>) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.skeleton} ${className}`}
      style={{ "--skeleton-delay": `${delay}ms` } as CSSProperties}
    />
  );
}

export function LoadingStatus({
  children,
  className,
  label
}: Readonly<{ children: ReactNode; className: string; label: string }>) {
  return (
    <section
      aria-busy="true"
      aria-label={label}
      aria-live="polite"
      className={className}
      role="status"
    >
      <span className="sr-only">{label}</span>
      {children}
    </section>
  );
}

export function PageHeaderSkeleton({
  actionCount = 1,
  region
}: Readonly<{ actionCount?: number; region: string }>) {
  return (
    <header aria-hidden="true" className={styles.pageHeader} data-skeleton-region={region}>
      <div className={styles.headerIdentity}>
        <Skeleton className={styles.lineLg} delay={30} />
        <Skeleton className={styles.lineSm} delay={70} />
      </div>
      {actionCount ? (
        <div className={styles.headerActions}>
          {Array.from({ length: actionCount }, (_, index) => (
            <Skeleton className={styles.button} delay={120 + index * 35} key={index} />
          ))}
        </div>
      ) : null}
    </header>
  );
}

export function EditorHeaderSkeleton({ region }: Readonly<{ region: string }>) {
  return (
    <header aria-hidden="true" className={styles.editorHeader} data-skeleton-region={region}>
      <Skeleton className={styles.iconButton} />
      <div className={styles.editorHeaderIdentity}>
        <div className={styles.editorTitleRow}>
          <Skeleton className={styles.lineLg} delay={35} />
          <Skeleton className={styles.badge} delay={70} />
        </div>
        <Skeleton className={styles.lineSm} delay={90} />
      </div>
      <div className={styles.headerActions}>
        <Skeleton className={styles.iconButton} delay={110} />
        <Skeleton className={styles.iconButton} delay={145} />
        <Skeleton className={styles.button} delay={180} />
      </div>
    </header>
  );
}

export function PanelHeading({ delay = 0 }: Readonly<{ delay?: number }>) {
  return (
    <div className={styles.panelHeader}>
      <div>
        <Skeleton className={styles.lineMd} delay={delay} />
        <Skeleton className={styles.lineSm} delay={delay + 40} />
      </div>
      <Skeleton className={styles.icon} delay={delay + 80} />
    </div>
  );
}
