"use client";
import {
  Activity,
  ServerCog,
  Database,
  DatabaseBackup,
  HardDrive,
  Mail,
  Globe,
  PanelsTopLeft,
  Cloud,
  type LucideIcon
} from "lucide-react";
import { Metrics, Report, ServiceBadge, styles, useOps } from "./shared";

const icons: Record<string, LucideIcon> = {
  website: Globe,
  admin: PanelsTopLeft,
  api: Activity,
  database: Database,
  storage: HardDrive,
  redis: Cloud,
  mail: Mail,
  worker: ServerCog,
  backup: DatabaseBackup
};
interface Overview {
  now: string;
  environment: string;
  uptime: number;
  memory: number;
  version: string | null;
  errors: number | null;
  checks: Record<string, string>;
}
export function OverviewPage() {
  const { label, number, time, bytes } = useOps();
  return (
    <Report<Overview> title="overview" description="overviewDesc" endpoint="overview">
      {(data) => (
        <>
          <Metrics
            items={[
              [label("environment"), label(data.environment)],
              [
                label("uptime"),
                number(Math.floor(data.uptime / 3600)) +
                  " " +
                  label("hour") +
                  " " +
                  number(Math.floor((data.uptime % 3600) / 60)) +
                  " " +
                  label("minute")
              ],
              [label("memory"), bytes(data.memory)],
              ...(data.errors === null
                ? []
                : [[label("errors"), number(data.errors)] as [string, string]])
            ]}
          />
          <div className="row">
            <h2>
              {label("now")} · {time(data.now)}
            </h2>
            {data.version && (
              <small className="muted">
                {label("version")} {data.version}
              </small>
            )}
          </div>
          <div className={styles.grid}>
            {Object.entries(data.checks).map(([type, status]) => {
              const Icon = icons[type] ?? Activity;
              return (
                <section key={type} className={"panel " + styles.service}>
                  <span className={styles.icon}>
                    <Icon aria-hidden size={21} />
                  </span>
                  <strong>{label(type)}</strong>
                  <ServiceBadge status={status} />
                </section>
              );
            })}
          </div>
          <p className="muted">{label("checkHint")}</p>
        </>
      )}
    </Report>
  );
}
