"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type {
  MediaFile,
  PricingComparisonRow,
  PricingModule,
  PricingPlan,
  PublicRequestType
} from "../../lib/types";

export const catalog = {
  plans: { href: "/pricing/plans", endpoint: "pricing-plans" },
  modules: { href: "/pricing/modules", endpoint: "pricing-modules" },
  comparison: { href: "/pricing/comparison-table", endpoint: "pricing-comparison-rows" }
} as const;

export type PricingKind = keyof typeof catalog;
export interface PricingData {
  plans: PricingPlan[];
  modules: PricingModule[];
  comparisons: PricingComparisonRow[];
  requestTypes: PublicRequestType[];
  media: MediaFile[];
}

export function usePricingData(kind: PricingKind, editing: boolean) {
  const { api, staff } = useAuth();
  const canWrite = hasPermission(staff, "pricing.write");
  const canRead = hasPermission(staff, "pricing.read") && (!editing || canWrite);
  const canReadMedia = hasPermission(staff, "media.read");
  const [data, setData] = useState<PricingData>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!canRead) return;
    let current = true;
    void Promise.all([
      api.pricingPlans(),
      kind === "modules" || (kind === "plans" && editing) ? api.pricingModules() : [],
      kind === "comparison" ? api.pricingComparisonRows() : [],
      kind === "plans" && editing ? api.get<PublicRequestType[]>("/public/request-types") : [],
      kind === "modules" && !editing && canReadMedia ? api.mediaOptions() : []
    ])
      .then(([plans, modules, comparisons, requestTypes, media]) => {
        if (current) setData({ plans, modules, comparisons, requestTypes, media });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [api, canRead, canReadMedia, editing, kind, attempt]);

  function retry() {
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  function removeItem(id: string) {
    setData(
      (current) =>
        current && {
          ...current,
          ...(kind === "modules"
            ? { modules: current.modules.filter((item) => item.id !== id) }
            : { comparisons: current.comparisons.filter((item) => item.id !== id) })
        }
    );
  }

  return { canRead, canWrite, canReadMedia, data, failed, retry, removeItem };
}
