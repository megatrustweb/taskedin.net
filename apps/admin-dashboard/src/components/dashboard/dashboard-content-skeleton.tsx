"use client";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./dashboard-content-skeleton.module.css";
import { DashboardSkeletonBlock as Skeleton } from "./dashboard-skeleton-block";
import shapes from "./dashboard-skeleton-shapes.module.css";

function WidgetSkeleton({
  children,
  delay,
  region
}: Readonly<{ children: React.ReactNode; delay: number; region: string }>) {
  return (
    <section aria-hidden="true" className={styles.widget} data-skeleton-region={region}>
      <div className={styles.widgetHeading}>
        <div>
          <Skeleton className={shapes.eyebrow} delay={delay} />
          <Skeleton className={shapes.heading} delay={delay + 35} />
          <Skeleton className={shapes.description} delay={delay + 70} />
        </div>
        <Skeleton className={shapes.control} delay={delay + 100} />
      </div>
      {children}
    </section>
  );
}

function ListRows({ count = 4, delay = 0 }: Readonly<{ count?: number; delay?: number }>) {
  return (
    <div className={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <div className={styles.listItem} key={index}>
          <Skeleton className={shapes.listIcon} delay={delay + index * 35} />
          <div>
            <Skeleton className={shapes.lineMedium} delay={delay + 30 + index * 35} />
            <Skeleton className={shapes.lineSmall} delay={delay + 60 + index * 35} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardContentSkeleton() {
  const { t } = useAdminI18n();
  return (
    <section
      aria-busy="true"
      aria-label={t("shell.loading.dashboard")}
      aria-live="polite"
      className={styles.root}
      data-skeleton-variant="dashboard"
      role="status"
    >
      <span className="sr-only">{t("shell.loading.dashboard")}</span>

      <section
        aria-hidden="true"
        className={styles.welcome}
        data-skeleton-region="dashboard-welcome"
      >
        <div className={styles.welcomeCopy}>
          <Skeleton className={shapes.eyebrow} />
          <Skeleton className={shapes.welcomeTitle} delay={40} />
          <Skeleton className={shapes.welcomeBody} delay={80} />
        </div>
        <div className={styles.welcomeStatus}>
          <Skeleton className={shapes.statusPill} delay={90} />
          <Skeleton className={shapes.lineSmall} delay={130} />
          <div className={styles.versionPills}>
            {[0, 1, 2].map((index) => (
              <Skeleton className={shapes.versionPill} delay={160 + index * 30} key={index} />
            ))}
          </div>
        </div>
      </section>

      <section aria-hidden="true" className={styles.kpiGrid} data-skeleton-region="dashboard-kpis">
        {[0, 1, 2, 3].map((index) => (
          <article className={styles.kpi} key={index}>
            <Skeleton className={shapes.kpiIcon} delay={index * 45} />
            <div>
              <Skeleton className={shapes.lineSmall} delay={50 + index * 45} />
              <Skeleton className={shapes.kpiValue} delay={85 + index * 45} />
              <Skeleton className={shapes.lineMedium} delay={120 + index * 45} />
            </div>
          </article>
        ))}
      </section>

      <div className={styles.primaryGrid}>
        <WidgetSkeleton delay={80} region="activity-chart">
          <div className={styles.chart}>
            {[56, 76, 44, 88, 62, 82, 52, 70].map((_, index) => (
              <Skeleton className={styles.chartBar} delay={150 + index * 30} key={index} />
            ))}
          </div>
        </WidgetSkeleton>
        <WidgetSkeleton delay={120} region="attention-queue">
          <ListRows count={4} delay={180} />
        </WidgetSkeleton>
      </div>

      <div className={styles.evenGrid}>
        <WidgetSkeleton delay={150} region="content-breakdown">
          <div className={styles.statusRows}>
            {[0, 1, 2, 3].map((index) => (
              <div className={styles.statusRow} key={index}>
                <Skeleton className={shapes.lineMedium} delay={200 + index * 30} />
                <Skeleton className={shapes.statusBar} delay={230 + index * 30} />
              </div>
            ))}
          </div>
        </WidgetSkeleton>
        <WidgetSkeleton delay={180} region="operational-health">
          <div className={styles.healthGrid}>
            {[0, 1].map((index) => (
              <div className={styles.healthCard} key={index}>
                <Skeleton className={shapes.donut} delay={230 + index * 45} />
                <div>
                  <Skeleton className={shapes.lineMedium} delay={265 + index * 45} />
                  <Skeleton className={shapes.lineSmall} delay={300 + index * 45} />
                </div>
              </div>
            ))}
          </div>
        </WidgetSkeleton>
      </div>

      <div className={styles.lowerGrid}>
        <WidgetSkeleton delay={210} region="recent-activity">
          <ListRows count={4} delay={270} />
        </WidgetSkeleton>
        <WidgetSkeleton delay={240} region="quick-actions">
          <div className={styles.quickGrid}>
            {[0, 1, 2, 3].map((index) => (
              <div className={styles.quickCard} key={index}>
                <Skeleton className={shapes.listIcon} delay={300 + index * 35} />
                <div>
                  <Skeleton className={shapes.lineMedium} delay={330 + index * 35} />
                  <Skeleton className={shapes.lineSmall} delay={360 + index * 35} />
                </div>
              </div>
            ))}
          </div>
        </WidgetSkeleton>
      </div>
    </section>
  );
}
