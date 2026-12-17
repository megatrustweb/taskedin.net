"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { dispatchAdminRouteNavigationStart } from "../../components/shell/admin-route-progress-core";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { activeDirtySources, type EditorDirtySource } from "./editor-dirty-state";
import {
  createEditorNavigationPermit,
  createEditorNavigationQueue,
  resolveGuardedAdminHref,
  type PendingEditorNavigation
} from "./editor-navigation-guard-core";
import { installEditorExitGuards } from "./editor-exit-guards";
import type { UnsavedChangesDialogProps } from "./unsaved-changes-dialog";

export {
  canInterceptEditorNavigation,
  confirmEditorHistoryNavigation,
  createEditorNavigationPermit,
  createEditorNavigationQueue,
  dispatchEditorAuthNavigationBypass,
  editorAuthNavigationBypassEvent,
  resolveGuardedAdminHref,
  shouldBlockEditorUnload
} from "./editor-navigation-guard-core";

export function useEditorNavigationGuard(sources: readonly EditorDirtySource[]): {
  permitNextNavigation(): void;
  requestNavigation(action: () => void, destinationHref?: string): void;
  dialogProps: UnsavedChangesDialogProps | null;
} {
  const { t } = useOptionalAdminI18n();
  const dirtySources = useMemo(() => activeDirtySources(sources), [sources]);
  const dirty = dirtySources.length > 0;
  const dirtyRef = useRef(dirty);
  const authBypassRef = useRef(false);
  const approvedRef = useRef(false);
  const approvalTimerRef = useRef<number | null>(null);
  const restoringHistoryRef = useRef(false);
  const permitRef = useRef(createEditorNavigationPermit());
  const queueRef = useRef(createEditorNavigationQueue());
  const restoreFocusRef = useRef<HTMLElement>(null);
  const nativePromptRef = useRef(t("common.editorSafety.unsaved.nativePrompt"));
  const [dialogOpen, setDialogOpen] = useState(false);
  dirtyRef.current = dirty;
  nativePromptRef.current = t("common.editorSafety.unsaved.nativePrompt");

  const approveNavigation = useCallback(() => {
    approvedRef.current = true;
    if (approvalTimerRef.current !== null) window.clearTimeout(approvalTimerRef.current);
    approvalTimerRef.current = window.setTimeout(() => {
      approvedRef.current = false;
      approvalTimerRef.current = null;
    }, 1_500);
  }, []);

  const enqueue = useCallback((pending: PendingEditorNavigation) => {
    if (!queueRef.current.request(pending)) return false;
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialogOpen(true);
    return true;
  }, []);

  const keepEditing = useCallback(() => {
    const pending = queueRef.current.take();
    setDialogOpen(false);
    pending?.cancel?.();
  }, []);

  const discardAndLeave = useCallback(() => {
    const pending = queueRef.current.take();
    setDialogOpen(false);
    if (!pending) return;
    approveNavigation();
    if (pending.destinationHref) dispatchAdminRouteNavigationStart(pending.destinationHref);
    pending.action();
  }, [approveNavigation]);

  const requestNavigation = useCallback(
    (action: () => void, destinationHref?: string) => {
      if (!dirtyRef.current || authBypassRef.current || permitRef.current.consume()) {
        approveNavigation();
        if (destinationHref) dispatchAdminRouteNavigationStart(destinationHref);
        action();
        return;
      }
      enqueue({ action, destinationHref });
    },
    [approveNavigation, enqueue]
  );

  const permitNextNavigation = useCallback(() => permitRef.current.grant(), []);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (!dirtyRef.current || authBypassRef.current) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const destinationHref = resolveGuardedAdminHref({
        altKey: event.altKey,
        button: event.button,
        ctrlKey: event.ctrlKey,
        currentHref: window.location.href,
        destinationHref: anchor.href,
        download: anchor.hasAttribute("download"),
        metaKey: event.metaKey,
        origin: window.location.origin,
        shiftKey: event.shiftKey,
        target: anchor.getAttribute("target")
      });
      if (!destinationHref) return;
      if (permitRef.current.consume()) {
        approveNavigation();
        return;
      }
      if (approvedRef.current) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      anchor.focus({ preventScroll: true });
      enqueue({
        action: () => {
          permitRef.current.grant();
          anchor.click();
        },
        destinationHref
      });
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, [approveNavigation, enqueue]);

  useEffect(() => {
    return installEditorExitGuards({
      approvedRef,
      approveNavigation,
      authBypassRef,
      dirtyRef,
      enqueue,
      nativePromptRef,
      permitRef,
      restoringHistoryRef,
      keepEditing
    });
  }, [approveNavigation, enqueue, keepEditing]);

  useEffect(
    () => () => {
      if (approvalTimerRef.current !== null) window.clearTimeout(approvalTimerRef.current);
    },
    []
  );

  return {
    permitNextNavigation,
    requestNavigation,
    dialogProps: dialogOpen
      ? {
          dirtySources,
          onDiscard: discardAndLeave,
          onKeepEditing: keepEditing,
          restoreFocusRef
        }
      : null
  };
}
