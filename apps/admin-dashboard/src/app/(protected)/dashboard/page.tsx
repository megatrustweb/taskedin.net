"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardOverviewView } from "../../../components/dashboard/dashboard-overview";
import { DashboardContentSkeleton } from "../../../components/dashboard/dashboard-content-skeleton";
import { ErrorState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { DashboardOverview, DashboardRange } from "../../../lib/types";

// Keep the last dashboard visible while a refresh or date range change is pending.
export default function DashboardPage() {
  const i18n = useAdminI18n();
  const { api, staff } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [range, setRange] = useState<DashboardRange>(30);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const requestSequence = useRef(0);

  const load = useCallback(
    async (selectedRange: DashboardRange) => {
      // An earlier response must never replace data or errors for a newer selection.
      const sequence = ++requestSequence.current;
      setRefreshing(true);
      setError(null);
      try {
        const result = await api.dashboardOverview(selectedRange);
        if (sequence === requestSequence.current) setData(result);
      } catch (loadError) {
        if (sequence === requestSequence.current) {
          setError(localizeAdminError(loadError, i18n, "dashboard.error.load"));
        }
      } finally {
        if (sequence === requestSequence.current) setRefreshing(false);
      }
    },
    [api, i18n]
  );

  useEffect(() => {
    void load(range);
  }, [load, range]);

  return (
    <>
      {error ? <ErrorState message={error} /> : null}
      {!data ? (
        <DashboardContentSkeleton />
      ) : (
        <DashboardOverviewView
          data={data}
          onRangeChange={setRange}
          onRefresh={() => void load(range)}
          range={range}
          refreshing={refreshing}
          staff={staff}
        />
      )}
    </>
  );
}
