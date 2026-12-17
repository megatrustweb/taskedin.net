"use client";

import { useEffect, useRef, useState } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupsApi } from "./api";
import type { PopupTargetConflict } from "./types";

export function usePopupTargetConflicts({
  api,
  campaignId,
  enabled = true,
  revision,
  targetMode,
  targetPageIds
}: {
  api: PopupsApi;
  campaignId?: string;
  enabled?: boolean;
  revision?: number;
  targetMode: "ALL_PAGES" | "SELECTED_PAGES";
  targetPageIds: string[];
}) {
  const { t } = useOptionalAdminI18n();
  const [conflicts, setConflicts] = useState<PopupTargetConflict[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestSequence = useRef(0);
  const targetKey = [...targetPageIds].sort().join("\0");

  useEffect(() => {
    const sequence = ++requestSequence.current;
    setConflicts([]);
    setError(null);
    if (!enabled || (targetMode === "SELECTED_PAGES" && !targetKey)) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      const requestedPageIds = targetKey ? targetKey.split("\0") : [];
      void api
        .checkTargetConflicts({ campaignId, targetMode, targetPageIds: requestedPageIds })
        .then((result) => {
          if (requestSequence.current === sequence) setConflicts(result.conflicts);
        })
        .catch(() => {
          if (requestSequence.current === sequence) {
            setConflicts([]);
            setError(t("popups.target.checkUnavailable"));
          }
        })
        .finally(() => {
          if (requestSequence.current === sequence) setIsLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      if (requestSequence.current === sequence) requestSequence.current += 1;
    };
  }, [api, campaignId, enabled, revision, t, targetKey, targetMode]);

  return { conflicts, error, isLoading };
}
