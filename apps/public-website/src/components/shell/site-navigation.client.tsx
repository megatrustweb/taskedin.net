"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PublicShellModel, ShellNavigationItem } from "../../lib/public-shell-model";
import { acquireOverlayLock, hasOpenOverlay } from "./overlay-lock";
import { SiteHeaderAction } from "./site-header-action";
import { NavigationBranch } from "./site-navigation-branch.client";
import {
  branchIds,
  closeDeepestOpenBranch,
  DESKTOP_NAVIGATION_MEDIA_QUERY,
  navigationActivationKeepsPageOpen,
  navigationActivationShouldClose,
  navigationBranches,
  nextGroupActivation
} from "./site-navigation-state";

export {
  closeDeepestOpenBranch,
  DESKTOP_NAVIGATION_MEDIA_QUERY,
  groupActivationRenderedOpen,
  navigationActivationKeepsPageOpen,
  navigationActivationShouldClose,
  nextGroupActivation
} from "./site-navigation-state";

function focusableElements(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(
    (element) => !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true"
  );
}

function renderedElement(element: HTMLElement) {
  if (!element.isConnected || element.closest('[aria-hidden="true"], [hidden], [inert]'))
    return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return Boolean(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
}

function navigationGroupFocusCandidates(element: HTMLElement) {
  const candidates: HTMLElement[] = [];
  let branch = element.closest<HTMLElement>(".shell-nav-item--group");
  while (branch) {
    const candidate = branch.querySelector<HTMLElement>(
      ":scope > .shell-navigation-group-heading > .cms-link, :scope > .shell-navigation-group-heading > .shell-group-trigger"
    );
    if (candidate) candidates.push(candidate);
    branch = branch.parentElement?.closest<HTMLElement>(".shell-nav-item--group") ?? null;
  }
  return candidates;
}

type NavigationModel = Pick<PublicShellModel, "brand" | "header" | "labels" | "navigation">;

// Toggling the drawer itself does not change the links or their disclosure state.
const MenuBranch = memo(NavigationBranch);

export function SiteNavigation({ model }: Readonly<{ model: NavigationModel }>) {
  const [desktop, setDesktop] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [finePointer, setFinePointer] = useState(false);
  const [mobileOpenIds, setMobileOpenIds] = useState<ReadonlySet<string>>(new Set());
  const [desktopOpenIds, setDesktopOpenIds] = useState<ReadonlySet<string>>(new Set());
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const desktopOpenOrderRef = useRef<string[]>([]);
  const desktopTriggerRefs = useRef(new Map<string, HTMLElement>());
  const suppressDesktopFocusOpenRef = useRef<string | null>(null);
  const branches = useMemo(() => navigationBranches(model.navigation), [model.navigation]);

  const closeDrawer = useCallback((restoreFocus = true) => {
    setDrawerOpen(false);
    setMobileOpenIds((current) => (current.size ? new Set<string>() : current));
    if (restoreFocus) mobileTriggerRef.current?.focus();
  }, []);
  const focusDesktopTrigger = useCallback((id: string | null) => {
    if (!id) return;
    const trigger = desktopTriggerRefs.current.get(id);
    if (!trigger) return;
    suppressDesktopFocusOpenRef.current = id;
    trigger.focus();
    if (suppressDesktopFocusOpenRef.current === id) suppressDesktopFocusOpenRef.current = null;
  }, []);
  const closeDesktop = useCallback(
    (restoreFocus = false) => {
      const restoreId = restoreFocus ? (desktopOpenOrderRef.current[0] ?? null) : null;
      desktopOpenOrderRef.current = [];
      setDesktopOpenIds((current) => (current.size ? new Set<string>() : current));
      focusDesktopTrigger(restoreId);
    },
    [focusDesktopTrigger]
  );

  useEffect(() => setEnhanced(true), []);
  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFinePointer(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_NAVIGATION_MEDIA_QUERY);
    let focusFrame: number | null = null;
    const scheduleFocus = (callback: () => void) => {
      if (focusFrame !== null) window.cancelAnimationFrame(focusFrame);
      focusFrame = window.requestAnimationFrame(() => {
        focusFrame = null;
        callback();
      });
    };
    const update = () => {
      const active = document.activeElement;
      const activeInsideNavigation =
        active instanceof HTMLElement && drawerRef.current?.contains(active);
      setDesktop(query.matches);
      if (query.matches) {
        const branchFallbacks =
          active instanceof HTMLElement ? navigationGroupFocusCandidates(active) : [];
        const activeHref = active instanceof HTMLAnchorElement ? active.href : null;
        closeDrawer(false);
        if (activeInsideNavigation) {
          scheduleFocus(() => {
            if (!(active instanceof HTMLElement) || renderedElement(active)) return;
            const branchFallback = branchFallbacks.find(renderedElement);
            const actionFallback = activeHref
              ? Array.from(
                  document.querySelectorAll<HTMLAnchorElement>(".shell-actions--desktop a")
                ).find((link) => link.href === activeHref && renderedElement(link))
              : null;
            const brandFallback = document.querySelector<HTMLElement>(".shell-brand");
            if (branchFallback) branchFallback.focus();
            else if (actionFallback) actionFallback.focus();
            else if (brandFallback && renderedElement(brandFallback)) brandFallback.focus();
          });
        }
      } else {
        closeDesktop(false);
        if (activeInsideNavigation) {
          scheduleFocus(() => mobileTriggerRef.current?.focus());
        }
      }
    };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
      if (focusFrame !== null) window.cancelAnimationFrame(focusFrame);
    };
  }, [closeDesktop, closeDrawer]);
  useEffect(() => {
    if (desktop || !drawerOpen) return;
    const lock = acquireOverlayLock();
    mobileCloseRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (lock.consumeEscape(event)) {
        closeDrawer(true);
        return;
      }
      if (event.key !== "Tab" || event.defaultPrevented || !drawerRef.current || !lock.isTopmost())
        return;
      const elements = focusableElements(drawerRef.current);
      if (!elements.length) return event.preventDefault();
      const first = elements[0];
      const last = elements.at(-1);
      const activeInside = drawerRef.current.contains(document.activeElement);
      if (event.shiftKey && (!activeInside || document.activeElement === first)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (!activeInside || document.activeElement === last)) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      lock.release();
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeDrawer, desktop, drawerOpen]);
  useEffect(() => {
    if (!desktop || !desktopOpenIds.size) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || hasOpenOverlay()) return;
      const next = closeDeepestOpenBranch(desktopOpenIds, desktopOpenOrderRef.current, branches);
      if (!next.closedId) return;
      event.preventDefault();
      desktopOpenOrderRef.current = next.openOrder;
      setDesktopOpenIds(next.openIds);
      focusDesktopTrigger(next.closedId);
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [branches, desktop, desktopOpenIds, focusDesktopTrigger]);

  const openDesktop = useCallback((id: string, trigger: HTMLElement) => {
    desktopTriggerRefs.current.set(id, trigger);
    if (suppressDesktopFocusOpenRef.current === id) {
      suppressDesktopFocusOpenRef.current = null;
      return;
    }
    desktopOpenOrderRef.current = [
      ...desktopOpenOrderRef.current.filter((openId) => openId !== id),
      id
    ];
    setDesktopOpenIds((current) => (current.has(id) ? current : new Set(current).add(id)));
  }, []);
  const toggleBranch = useCallback(
    (item: ShellNavigationItem, trigger: HTMLButtonElement, renderedOpen: boolean) => {
      const branch = branchIds(item);
      if (!desktop) {
        setMobileOpenIds((current) => nextGroupActivation(current, branch, renderedOpen));
        return;
      }
      desktopTriggerRefs.current.set(item.id, trigger);
      const branchSet = new Set(branch);
      desktopOpenOrderRef.current = renderedOpen
        ? desktopOpenOrderRef.current.filter((id) => !branchSet.has(id))
        : [...desktopOpenOrderRef.current.filter((id) => id !== item.id), item.id];
      setDesktopOpenIds((current) => nextGroupActivation(current, branch, renderedOpen));
    },
    [desktop]
  );
  const closeDesktopBranch = useCallback(
    (item: ShellNavigationItem) => {
      if (!desktop) return;
      const ids = new Set(branchIds(item));
      desktopOpenOrderRef.current = desktopOpenOrderRef.current.filter((id) => !ids.has(id));
      setDesktopOpenIds((current) => new Set([...current].filter((id) => !ids.has(id))));
    },
    [desktop]
  );
  const routeSelectionRestoresFocus = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return null;
    const anchor = target.closest("a");
    if (!anchor || !navigationActivationShouldClose(event.button)) return null;
    return navigationActivationKeepsPageOpen({
      altKey: event.altKey,
      button: event.button,
      ctrlKey: event.ctrlKey,
      currentHref: window.location.href,
      download: anchor.hasAttribute("download"),
      href: anchor.href,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      target: anchor.target
    });
  };
  const closeOnRouteSelection = (event: ReactMouseEvent<HTMLElement>) => {
    const restoreFocus = routeSelectionRestoresFocus(event);
    if (restoreFocus === null) return;
    if (desktop) closeDesktop(restoreFocus);
    else closeDrawer(restoreFocus);
  };
  const activeOpenIds = desktop ? desktopOpenIds : mobileOpenIds;

  return (
    <div className="shell-menu-wrap">
      <button
        aria-controls="shell-mobile-drawer"
        aria-expanded={drawerOpen}
        aria-label={model.header.mobileMenuLabel}
        className="shell-menu-button"
        data-enhanced={enhanced ? "true" : "false"}
        onClick={() => setDrawerOpen(true)}
        ref={mobileTriggerRef}
        type="button"
      >
        <span aria-hidden="true" className="shell-menu-icon">
          ☰
        </span>
        <span className="shell-visually-hidden">{model.header.mobileMenuLabel}</span>
      </button>
      <button
        aria-label={model.labels.backdrop}
        className="shell-backdrop"
        data-page-scroll-native
        data-enhanced={enhanced ? "true" : "false"}
        data-open={drawerOpen ? "true" : "false"}
        onClick={() => closeDrawer(true)}
        tabIndex={-1}
        type="button"
      />
      <div
        aria-hidden={enhanced && !desktop ? !drawerOpen : false}
        aria-label={model.labels.primaryNavigation}
        aria-modal={enhanced && !desktop ? "true" : undefined}
        className="shell-navigation-surface shell-drawer"
        data-page-scroll-native
        data-enhanced={enhanced ? "true" : "false"}
        data-open={!enhanced || desktop || drawerOpen ? "true" : "false"}
        id="shell-mobile-drawer"
        inert={enhanced && !desktop && !drawerOpen}
        onAuxClickCapture={closeOnRouteSelection}
        onClickCapture={closeOnRouteSelection}
        ref={drawerRef}
        role={enhanced && !desktop ? "dialog" : undefined}
      >
        <div className="shell-drawer-header">
          <span className="shell-drawer-title">{model.brand.name}</span>
          <button
            aria-label={model.labels.closeMenu}
            className="shell-drawer-close"
            onClick={() => closeDrawer(true)}
            ref={mobileCloseRef}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <nav
          aria-label={model.labels.primaryNavigation}
          className="shell-nav shell-nav--responsive"
          data-enhanced={enhanced ? "true" : "false"}
        >
          <ul className="shell-nav-list shell-mobile-nav-list">
            {model.navigation.map((item) => (
              <MenuBranch
                desktop={desktop}
                enhanced={enhanced}
                finePointer={finePointer}
                item={item}
                key={item.id}
                onCloseBranch={closeDesktopBranch}
                onOpen={openDesktop}
                onToggle={toggleBranch}
                openIds={activeOpenIds}
              />
            ))}
          </ul>
        </nav>
        <div className="shell-mobile-actions">
          {model.header.actions.map((action) => (
            <SiteHeaderAction action={action} key={action.id} />
          ))}
        </div>
      </div>
    </div>
  );
}
