export interface AdminNavigationIntent {
  altKey: boolean;
  button: number;
  ctrlKey: boolean;
  currentHref: string;
  destinationHref: string;
  download: boolean;
  metaKey: boolean;
  origin: string;
  shiftKey: boolean;
  target: string | null;
}

export type AdminRouteSkeletonVariant =
  | "dashboard"
  | "pages-list"
  | "templates-list"
  | "popups-list"
  | "blocks-list"
  | "page-form"
  | "page-editor"
  | "template-form"
  | "template-editor"
  | "block-editor"
  | "workspace";

export interface AdminRoutePendingState {
  destinationHref: string;
  skeletonVariant: AdminRouteSkeletonVariant;
}

export const adminRouteNavigationStartEvent = "taskedin:admin-route-navigation-start";

interface AdminRouteNavigationStartDetail {
  destinationHref: string;
}

export function dispatchAdminRouteNavigationStart(
  destinationHref: string,
  target: EventTarget = window
): void {
  const event = new Event(adminRouteNavigationStartEvent);
  Object.defineProperty(event, "detail", {
    configurable: false,
    enumerable: true,
    value: { destinationHref } satisfies AdminRouteNavigationStartDetail
  });
  target.dispatchEvent(event);
}

export function readAdminRouteNavigationStart(event: Event): string | null {
  if (event.type !== adminRouteNavigationStartEvent || !("detail" in event)) return null;
  const detail = (event as Event & { detail?: unknown }).detail;
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const destinationHref = (detail as Partial<AdminRouteNavigationStartDetail>).destinationHref;
  return typeof destinationHref === "string" && destinationHref.length > 0 ? destinationHref : null;
}

const adminRouteBase = "https://admin.taskedin.invalid";

export function resolveAdminRouteSkeletonVariant(href: string): AdminRouteSkeletonVariant {
  try {
    const destination = new URL(href, adminRouteBase);
    if (destination.origin !== adminRouteBase) return "workspace";

    const pathname = destination.pathname.replace(/\/+$/, "") || "/";
    const segments = pathname.split("/").filter(Boolean);

    if (segments.length === 1 && segments[0] === "dashboard") return "dashboard";
    if (segments[0] === "popups") {
      if (segments.length === 1 || (segments.length === 2 && segments[1] === "types"))
        return "popups-list";
      if (segments.length === 2 && segments[1] === "leads") return "pages-list";
      if (segments.length === 3 && segments[2] === "preview") return "page-editor";
      if (
        segments.length === 2 ||
        (segments.length === 3 && ["types", "leads"].includes(segments[1]!))
      )
        return "template-editor";
      return "workspace";
    }
    if (segments[0] !== "pages") return "workspace";
    if (segments.length === 1) return "pages-list";

    const section = segments[1];
    if (segments.length === 2) {
      if (section === "new") return "page-form";
      if (section === "templates") return "templates-list";
      if (section === "blocks") return "blocks-list";
      return "page-editor";
    }

    if (segments.length === 3) {
      if (section === "templates") {
        return segments[2] === "new" ? "template-form" : "template-editor";
      }
      if (section === "blocks") return "block-editor";
    }

    return "workspace";
  } catch {
    return "workspace";
  }
}

export function createAdminRoutePendingState(destinationHref: string): AdminRoutePendingState {
  return {
    destinationHref,
    skeletonVariant: resolveAdminRouteSkeletonVariant(destinationHref)
  };
}

export function isAdminRoutePendingDestination(currentHref: string, pendingHref: string): boolean {
  try {
    const current = new URL(currentHref, adminRouteBase);
    const pending = new URL(pendingHref, adminRouteBase);
    if (current.origin !== adminRouteBase || pending.origin !== adminRouteBase) return false;

    const currentPath = current.pathname.replace(/\/+$/, "") || "/";
    const pendingPath = pending.pathname.replace(/\/+$/, "") || "/";
    return currentPath === pendingPath && current.search === pending.search;
  } catch {
    return false;
  }
}

export function resolveTrackableAdminHref(intent: AdminNavigationIntent) {
  if (
    intent.button !== 0 ||
    intent.altKey ||
    intent.ctrlKey ||
    intent.metaKey ||
    intent.shiftKey ||
    intent.download ||
    (intent.target && intent.target.toLowerCase() !== "_self")
  ) {
    return null;
  }

  try {
    const current = new URL(intent.currentHref, intent.origin);
    const destination = new URL(intent.destinationHref, intent.origin);

    if (destination.origin !== intent.origin) return null;
    if (`${current.pathname}${current.search}` === `${destination.pathname}${destination.search}`) {
      return null;
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return null;
  }
}
