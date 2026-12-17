"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AuthenticatedStaff } from "../../lib/types";
import type { SidebarGroup } from "../sidebar-config";
import { SidebarEntryList } from "./sidebar-entry";

export interface SidebarFlyoutProps {
  group: SidebarGroup;
  activeEntryHref: string | null;
  staff: AuthenticatedStaff;
  keyboardOpened: boolean;
  anchorTop: number;
  onDismiss: () => void;
  onNavigate: () => void;
  returnFocus: () => void;
}

export function SidebarFlyout({
  group,
  activeEntryHref,
  staff,
  keyboardOpened,
  anchorTop,
  onDismiss,
  onNavigate,
  returnFocus
}: Readonly<SidebarFlyoutProps>) {
  const { t } = useAdminI18n();
  const flyoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!keyboardOpened) return;
    flyoutRef.current?.querySelector<HTMLElement>("[data-sidebar-flyout-link]")?.focus();
  }, [group.key, keyboardOpened]);

  return (
    <div
      aria-label={t("shell.sidebar.navigationLabel", { label: t(group.labelKey) })}
      className="sidebar-flyout"
      data-sidebar-flyout=""
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onDismiss();
        returnFocus();
      }}
      ref={flyoutRef}
      role="navigation"
      style={{ "--sidebar-flyout-top": `${anchorTop}px` } as CSSProperties}
    >
      <div className="sidebar-flyout-heading">{t(group.labelKey)}</div>
      <div className="sidebar-flyout-list">
        <SidebarEntryList
          activeEntryHref={activeEntryHref}
          items={group.items}
          onNavigate={onNavigate}
          staff={staff}
        />
      </div>
    </div>
  );
}
