import type { CSSProperties } from "react";

import styles from "./dashboard-skeleton-block.module.css";

export function DashboardSkeletonBlock({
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
