import {
  resolveTrackableAdminHref,
  type AdminNavigationIntent
} from "../../components/shell/admin-route-progress-core";

export const editorAuthNavigationBypassEvent = "taskedin:editor-auth-navigation-bypass";

export interface PendingEditorNavigation {
  action: () => void;
  cancel?: () => void;
  destinationHref?: string;
}

export function resolveGuardedAdminHref(intent: AdminNavigationIntent) {
  return resolveTrackableAdminHref(intent);
}

export function canInterceptEditorNavigation({
  canIntercept,
  currentHref,
  destinationHref,
  hashChange,
  origin
}: Readonly<{
  canIntercept: boolean;
  currentHref: string;
  destinationHref: string;
  hashChange: boolean;
  origin: string;
}>) {
  if (!canIntercept || hashChange) return false;
  try {
    const current = new URL(currentHref, origin);
    const destination = new URL(destinationHref, origin);
    if (current.origin !== origin || destination.origin !== origin) return false;
    return (
      `${current.pathname}${current.search}` !== `${destination.pathname}${destination.search}`
    );
  } catch {
    return false;
  }
}

export function createEditorNavigationPermit() {
  let granted = false;
  return {
    consume() {
      if (!granted) return false;
      granted = false;
      return true;
    },
    grant() {
      granted = true;
    },
    isGranted() {
      return granted;
    }
  };
}

export function createEditorNavigationQueue() {
  let pending: PendingEditorNavigation | null = null;
  return {
    peek: () => pending,
    request(next: PendingEditorNavigation) {
      if (pending) return false;
      pending = next;
      return true;
    },
    take() {
      const value = pending;
      pending = null;
      return value;
    }
  };
}

export function shouldBlockEditorUnload({
  authBypass,
  dirty,
  permitted
}: Readonly<{ authBypass: boolean; dirty: boolean; permitted: boolean }>) {
  return dirty && !permitted && !authBypass;
}

export function isEditorReloadShortcut(
  event: Pick<KeyboardEvent, "altKey" | "code" | "ctrlKey" | "isComposing" | "key" | "metaKey">
) {
  if (event.isComposing || event.altKey) return false;
  return (
    event.key === "F5" ||
    ((event.ctrlKey || event.metaKey) && (event.code === "KeyR" || event.key.toLowerCase() === "r"))
  );
}

export function dispatchEditorAuthNavigationBypass(target: EventTarget = window) {
  target.dispatchEvent(new Event(editorAuthNavigationBypassEvent));
}
