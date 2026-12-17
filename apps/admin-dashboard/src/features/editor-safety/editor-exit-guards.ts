import { adminHistoryRestorationDelta } from "../../components/shell/admin-history-position";
import { dispatchAdminRouteNavigationStart } from "../../components/shell/admin-route-progress-core";
import {
  canInterceptEditorNavigation,
  confirmEditorHistoryNavigation,
  editorAuthNavigationBypassEvent,
  shouldBlockEditorUnload,
  type createEditorNavigationPermit,
  type PendingEditorNavigation
} from "./editor-navigation-guard-core";

interface NavigationEventLike extends Event {
  canIntercept: boolean;
  destination: { key: string; url: string };
  hashChange: boolean;
  navigationType: "push" | "reload" | "replace" | "traverse";
  intercept(options: { handler: () => Promise<void> }): void;
}

interface NavigationLike extends EventTarget {
  addEventListener(type: "navigate", listener: (event: Event) => void): void;
  removeEventListener(type: "navigate", listener: (event: Event) => void): void;
  traverseTo(key: string): unknown;
}

export interface EditorExitGuardRefs {
  approvedRef: { current: boolean };
  approveNavigation: () => void;
  authBypassRef: { current: boolean };
  dirtyRef: { current: boolean };
  enqueue: (pending: PendingEditorNavigation) => boolean;
  keepEditing: () => void;
  nativePromptRef: { current: string };
  permitRef: { current: ReturnType<typeof createEditorNavigationPermit> };
  restoringHistoryRef: { current: boolean };
}

export function installEditorExitGuards(refs: EditorExitGuardRefs) {
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  let guardedHref = window.location.href;
  const handleBeforeUnload = (event: BeforeUnloadEvent) => {
    if (
      !shouldBlockEditorUnload({
        authBypass: refs.authBypassRef.current,
        dirty: refs.dirtyRef.current,
        permitted: refs.approvedRef.current || refs.permitRef.current.isGranted()
      })
    )
      return;
    event.preventDefault();
    event.returnValue = refs.nativePromptRef.current;
  };
  const handleAuthBypass = () => {
    refs.authBypassRef.current = true;
    refs.keepEditing();
  };
  const handleNavigate = (rawEvent: Event) => {
    const event = rawEvent as NavigationEventLike;
    if (!refs.dirtyRef.current || refs.authBypassRef.current) {
      guardedHref = event.destination.url;
      return;
    }
    if (refs.permitRef.current.consume()) {
      refs.approveNavigation();
      guardedHref = event.destination.url;
      return;
    }
    if (refs.approvedRef.current) {
      guardedHref = event.destination.url;
      return;
    }
    if (
      !canInterceptEditorNavigation({
        canIntercept: event.canIntercept,
        currentHref: guardedHref,
        destinationHref: event.destination?.url,
        hashChange: event.hashChange,
        origin: window.location.origin
      })
    ) {
      guardedHref = event.destination.url;
      return;
    }
    if (navigation && event.navigationType === "traverse") {
      event.preventDefault();
      refs.enqueue({
        action: () => void navigation.traverseTo(event.destination.key),
        destinationHref: event.destination.url
      });
      return;
    }
    event.intercept({
      handler: () =>
        new Promise<void>((resolve, reject) => {
          if (
            !refs.enqueue({
              action: resolve,
              cancel: () => reject(new Error("Admin navigation cancelled")),
              destinationHref: new URL(event.destination.url).href
            })
          )
            reject(new Error("Another Admin navigation is pending"));
        }).then(() => {
          guardedHref = event.destination.url;
        })
    });
  };
  const handlePopState = (event: PopStateEvent) => {
    if (navigation || refs.authBypassRef.current || !refs.dirtyRef.current) return;
    if (refs.restoringHistoryRef.current) {
      refs.restoringHistoryRef.current = false;
      event.stopImmediatePropagation();
      return;
    }
    if (refs.approvedRef.current || refs.permitRef.current.consume()) {
      refs.approveNavigation();
      return;
    }
    if (
      confirmEditorHistoryNavigation(
        (message) => window.confirm(message),
        refs.nativePromptRef.current
      )
    ) {
      refs.approveNavigation();
      dispatchAdminRouteNavigationStart(window.location.href);
      return;
    }
    event.stopImmediatePropagation();
    const delta = adminHistoryRestorationDelta(event);
    if (delta !== null) {
      refs.restoringHistoryRef.current = true;
      window.history.go(delta);
    }
  };

  window.addEventListener("beforeunload", handleBeforeUnload);
  window.addEventListener(editorAuthNavigationBypassEvent, handleAuthBypass);
  window.addEventListener("popstate", handlePopState, true);
  navigation?.addEventListener("navigate", handleNavigate);
  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
    window.removeEventListener(editorAuthNavigationBypassEvent, handleAuthBypass);
    window.removeEventListener("popstate", handlePopState, true);
    navigation?.removeEventListener("navigate", handleNavigate);
  };
}
