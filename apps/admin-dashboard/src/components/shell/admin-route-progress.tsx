"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { startAdminHistoryPositionTracking } from "./admin-history-position";
import { AdminContentSkeleton } from "./admin-content-skeleton";
import {
  adminRouteNavigationStartEvent,
  createAdminRoutePendingState,
  isAdminRoutePendingDestination,
  readAdminRouteNavigationStart,
  resolveTrackableAdminHref,
  type AdminRoutePendingState
} from "./admin-route-progress-core";
import styles from "./admin-route-progress.module.css";

const MINIMUM_VISIBLE_MS = 240;
const MAXIMUM_PENDING_MS = 15_000;

export function AdminRouteProgress({
  children,
  currentHref
}: Readonly<{ children: React.ReactNode; currentHref: string }>) {
  const { t } = useAdminI18n();
  const [pendingRoute, setPendingRoute] = useState<AdminRoutePendingState | null>(null);
  const pending = pendingRoute !== null;
  const pendingRef = useRef(false);
  const pendingRouteRef = useRef<AdminRoutePendingState | null>(null);
  const pendingStartedAtRef = useRef(0);
  const finishTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  useLayoutEffect(() => startAdminHistoryPositionTracking(), []);

  const clearTimer = useCallback((timerRef: { current: number | null }) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const finishPending = useCallback(() => {
    if (!pendingRef.current) return;
    clearTimer(fallbackTimerRef);
    clearTimer(finishTimerRef);

    const elapsed = performance.now() - pendingStartedAtRef.current;
    finishTimerRef.current = window.setTimeout(
      () => {
        pendingRef.current = false;
        pendingRouteRef.current = null;
        setPendingRoute(null);
        finishTimerRef.current = null;
      },
      Math.max(0, MINIMUM_VISIBLE_MS - elapsed)
    );
  }, [clearTimer]);

  const startPending = useCallback(
    (destinationHref: string) => {
      if (pendingRouteRef.current?.destinationHref === destinationHref) return;
      clearTimer(finishTimerRef);
      clearTimer(fallbackTimerRef);
      pendingRef.current = true;
      pendingStartedAtRef.current = performance.now();
      const nextPendingRoute = createAdminRoutePendingState(destinationHref);
      pendingRouteRef.current = nextPendingRoute;
      setPendingRoute(nextPendingRoute);
      fallbackTimerRef.current = window.setTimeout(() => {
        pendingRef.current = false;
        pendingRouteRef.current = null;
        setPendingRoute(null);
        fallbackTimerRef.current = null;
      }, MAXIMUM_PENDING_MS);
    },
    [clearTimer]
  );

  useEffect(() => {
    // A fast push/back can settle on the already rendered URL before React
    // observes the intermediate entry. Check the new pending request too.
    if (pendingRoute && isAdminRoutePendingDestination(currentHref, pendingRoute.destinationHref)) {
      finishPending();
    }
  }, [currentHref, pendingRoute, finishPending]);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      const destination = resolveTrackableAdminHref({
        altKey: event.altKey,
        button: event.button,
        ctrlKey: event.ctrlKey,
        currentHref,
        destinationHref: anchor.href,
        download: anchor.hasAttribute("download"),
        metaKey: event.metaKey,
        origin: window.location.origin,
        shiftKey: event.shiftKey,
        target: anchor.getAttribute("target")
      });

      if (destination) startPending(destination);
    }

    function handleHistoryNavigation() {
      const destination = `${window.location.pathname}${window.location.search}`;
      if (!pendingRef.current && isAdminRoutePendingDestination(currentHref, destination)) return;
      startPending(destination);
    }

    function handleApprovedNavigation(event: Event) {
      const destinationHref = readAdminRouteNavigationStart(event);
      if (destinationHref) startPending(destinationHref);
    }

    document.addEventListener("click", handleDocumentClick);
    window.addEventListener(adminRouteNavigationStartEvent, handleApprovedNavigation);
    window.addEventListener("popstate", handleHistoryNavigation);
    return () => {
      document.removeEventListener("click", handleDocumentClick);
      window.removeEventListener(adminRouteNavigationStartEvent, handleApprovedNavigation);
      window.removeEventListener("popstate", handleHistoryNavigation);
    };
  }, [currentHref, startPending]);

  useEffect(
    () => () => {
      clearTimer(fallbackTimerRef);
      clearTimer(finishTimerRef);
    },
    [clearTimer]
  );

  return (
    <>
      <div
        aria-hidden={!pending}
        aria-label={pending ? t("shell.loading.adminPage") : undefined}
        aria-valuetext={pending ? t("shell.loading.progress") : undefined}
        className={styles.track}
        data-visible={pending ? "true" : "false"}
        role={pending ? "progressbar" : undefined}
      >
        <span className={styles.bar} />
      </div>
      <span aria-live="polite" className="sr-only" role="status">
        {pending ? t("shell.loading.adminPage") : ""}
      </span>
      <div aria-busy={pending} className="content" data-route-pending={pending ? "true" : "false"}>
        {pending ? <AdminContentSkeleton variant={pendingRoute.skeletonVariant} /> : children}
      </div>
    </>
  );
}
