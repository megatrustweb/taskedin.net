import { adminHistoryRestorationDelta } from "../../components/shell/admin-history-position";
import {
  canInterceptEditorNavigation,
  editorAuthNavigationBypassEvent,
  isEditorReloadShortcut,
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
}

export function installEditorExitGuards(refs: EditorExitGuardRefs) {
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  let guardedHref = window.location.href;
  let restoring: PendingEditorNavigation | undefined;
  const shouldGuard = () =>
    shouldBlockEditorUnload({
      authBypass: refs.authBypassRef.current,
      dirty: refs.dirtyRef.current,
      permitted: refs.approvedRef.current || refs.permitRef.current.isGranted()
    });
  const requestReload = (event: Event) => {
    if (!event.cancelable || event.defaultPrevented || !shouldGuard()) return;
    event.preventDefault();
    refs.enqueue({ action: () => window.location.reload() });
  };
  const handleShortcut = (event: KeyboardEvent) => {
    if (isEditorReloadShortcut(event)) requestReload(event);
  };
  const handleBeforeUnload = (event: BeforeUnloadEvent) => {
    // Tab close and some browser UI actions cannot display an application dialog.
    if (!shouldGuard()) return;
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
    if (event.navigationType === "reload") {
      requestReload(event);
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
    if (restoring) {
      event.stopImmediatePropagation();
      refs.enqueue(restoring);
      restoring = undefined;
      return;
    }
    if (refs.approvedRef.current || refs.permitRef.current.consume()) {
      refs.approveNavigation();
      return;
    }
    const delta = adminHistoryRestorationDelta(event);
    if (delta !== null) {
      // popstate has already changed the URL. Restore it before asking, then
      // replay the original traversal once if the author confirms.
      event.stopImmediatePropagation();
      restoring = {
        action: () => window.history.go(-delta),
        destinationHref: window.location.href
      };
      window.history.go(delta);
    }
  };

  window.addEventListener("beforeunload", handleBeforeUnload);
  window.addEventListener("keydown", handleShortcut, true);
  window.addEventListener(editorAuthNavigationBypassEvent, handleAuthBypass);
  window.addEventListener("popstate", handlePopState, true);
  navigation?.addEventListener("navigate", handleNavigate);
  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
    window.removeEventListener("keydown", handleShortcut, true);
    window.removeEventListener(editorAuthNavigationBypassEvent, handleAuthBypass);
    window.removeEventListener("popstate", handlePopState, true);
    navigation?.removeEventListener("navigate", handleNavigate);
  };
}
