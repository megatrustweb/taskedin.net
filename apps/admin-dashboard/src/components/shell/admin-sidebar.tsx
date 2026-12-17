"use client";

import Link from "next/link";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent, type RefObject } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { canAccessSidebarItem } from "../../lib/rbac";
import type { AuthenticatedStaff } from "../../lib/types";
import { GlobalTooltip } from "../global-tooltip";
import {
  dashboardSidebarEntry,
  sidebarGroups,
  type SidebarEntry,
  type SidebarGroup
} from "../sidebar-config";
import { SidebarEntryList } from "./sidebar-entry";
import { SidebarFlyout } from "./sidebar-flyout";

export interface AdminSidebarProps {
  staff: AuthenticatedStaff;
  brandName: string;
  logoUrl: string | null;
  activeEntryHref: string | null;
  activeGroupKey: string | null;
  openGroupKey: string | null;
  flyoutGroupKey: string | null;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapsed: () => void;
  onToggleGroup: (groupKey: string) => void;
  onCloseMobile: () => void;
  onDismissLayers: () => void;
  sidebarRef?: RefObject<HTMLElement | null>;
}

function visibleEntries(staff: AuthenticatedStaff, items: SidebarEntry[]): SidebarEntry[] {
  return items
    .filter((item) => canAccessSidebarItem(staff, item))
    .map((item) =>
      item.children ? { ...item, children: visibleEntries(staff, item.children) } : item
    );
}

export function AdminSidebar({
  staff,
  brandName,
  logoUrl,
  activeEntryHref,
  activeGroupKey,
  openGroupKey,
  flyoutGroupKey,
  isCollapsed,
  isMobileOpen,
  onToggleCollapsed,
  onToggleGroup,
  onCloseMobile,
  onDismissLayers,
  sidebarRef
}: Readonly<AdminSidebarProps>) {
  const { direction, t } = useAdminI18n();
  const triggerRefs = useRef(new Map<string, HTMLButtonElement>());
  const [keyboardFlyoutKey, setKeyboardFlyoutKey] = useState<string | null>(null);
  const [flyoutTop, setFlyoutTop] = useState(96);
  const groups = useMemo(
    () =>
      sidebarGroups
        .map((group) => ({ ...group, items: visibleEntries(staff, group.items) }))
        .filter((group) => group.items.length > 0),
    [staff]
  );
  const flyoutGroup = groups.find((group) => group.key === flyoutGroupKey) ?? null;
  const railCollapsed = isCollapsed && !isMobileOpen;
  const expandedLogoSource = logoUrl ?? "/brand/taskedin-logo-land.png";
  const compactLogoSource = "/brand/taskedin-favicon.png";

  function handleGroupActivation(group: SidebarGroup, event: MouseEvent<HTMLButtonElement>) {
    setKeyboardFlyoutKey(railCollapsed && event.detail === 0 ? group.key : null);
    setFlyoutTop(Math.max(84, event.currentTarget.getBoundingClientRect().top - 8));
    onToggleGroup(group.key);
  }

  return (
    <>
      {isMobileOpen ? (
        <button
          aria-label={t("shell.sidebar.closeNavigation")}
          className="sidebar-backdrop visible"
          onClick={onCloseMobile}
          type="button"
        />
      ) : null}
      <aside
        aria-label={t("shell.sidebar.adminNavigation")}
        className={`admin-sidebar${railCollapsed ? " collapsed" : ""}${isMobileOpen ? " mobile-open" : ""}`}
        data-active-group={activeGroupKey ?? undefined}
        data-sidebar-mode={railCollapsed ? "collapsed" : "expanded"}
        ref={sidebarRef}
      >
        <div className="sidebar-brand-row">
          <Link
            aria-label={t("shell.sidebar.brandDashboard", { brand: brandName })}
            className="sidebar-brand-link"
            href="/dashboard"
          >
            <span className="sidebar-logo-frame">
              <img
                className="sidebar-logo sidebar-logo-expanded"
                src={expandedLogoSource}
                alt={t("shell.sidebar.brandLogo", { brand: brandName })}
              />
              <img
                aria-hidden="true"
                className="sidebar-logo sidebar-logo-compact"
                src={compactLogoSource}
                alt=""
              />
            </span>
          </Link>
          <button
            aria-label={t("shell.sidebar.closeNavigation")}
            className="sidebar-mobile-close"
            onClick={onCloseMobile}
            type="button"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>

        <nav className="sidebar-navigation" aria-label={t("shell.sidebar.cmsSections")}>
          <GlobalTooltip
            content={t(dashboardSidebarEntry.labelKey)}
            disabled={!railCollapsed}
            placement={direction === "rtl" ? "left" : "right"}
          >
            <Link
              aria-current={activeEntryHref === dashboardSidebarEntry.href ? "page" : undefined}
              aria-label={t(dashboardSidebarEntry.labelKey)}
              className={`sidebar-group-trigger sidebar-dashboard-link${activeEntryHref === dashboardSidebarEntry.href ? " active" : ""}`}
              data-sidebar-trigger=""
              href={dashboardSidebarEntry.href}
              onClick={onCloseMobile}
            >
              {dashboardSidebarEntry.icon ? (
                <dashboardSidebarEntry.icon
                  aria-hidden="true"
                  className="sidebar-group-icon"
                  size={20}
                />
              ) : null}
              <span className="sidebar-group-label">{t(dashboardSidebarEntry.labelKey)}</span>
            </Link>
          </GlobalTooltip>

          <div className="sidebar-groups">
            {groups.map((group) => {
              const Icon = group.icon;
              const expanded = railCollapsed
                ? flyoutGroupKey === group.key
                : openGroupKey === group.key;
              const panelId = `sidebar-group-panel-${group.key}`;
              const triggerId = `sidebar-group-trigger-${group.key}`;

              return (
                <section className="sidebar-group" key={group.key}>
                  <GlobalTooltip
                    content={t(group.labelKey)}
                    disabled={!railCollapsed || expanded}
                    placement={direction === "rtl" ? "left" : "right"}
                  >
                    <button
                      aria-controls={panelId}
                      aria-expanded={expanded}
                      aria-label={t(group.labelKey)}
                      className={`sidebar-group-trigger${activeGroupKey === group.key ? " active-group" : ""}`}
                      data-sidebar-trigger=""
                      id={triggerId}
                      onClick={(event) => handleGroupActivation(group, event)}
                      ref={(element) => {
                        if (element) triggerRefs.current.set(group.key, element);
                        else triggerRefs.current.delete(group.key);
                      }}
                      type="button"
                    >
                      <Icon aria-hidden="true" className="sidebar-group-icon" size={20} />
                      <span className="sidebar-group-label">{t(group.labelKey)}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`sidebar-group-chevron${expanded ? " rotated" : ""}`}
                        size={16}
                      />
                    </button>
                  </GlobalTooltip>
                  {!railCollapsed ? (
                    <div
                      aria-hidden={!expanded}
                      className={`sidebar-accordion-panel${expanded ? " open" : ""}`}
                      id={panelId}
                    >
                      <div className="sidebar-accordion-inner">
                        <SidebarEntryList
                          activeEntryHref={activeEntryHref}
                          items={group.items}
                          onNavigate={onCloseMobile}
                          staff={staff}
                        />
                      </div>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </nav>

        <div className="sidebar-footer">
          <GlobalTooltip
            content={t("shell.sidebar.expandSidebar")}
            disabled={!railCollapsed}
            placement={direction === "rtl" ? "left" : "right"}
          >
            <button
              aria-label={
                railCollapsed
                  ? t("shell.sidebar.expandSidebar")
                  : t("shell.sidebar.collapseSidebar")
              }
              className="sidebar-collapse-button"
              onClick={onToggleCollapsed}
              type="button"
            >
              {railCollapsed ? (
                <PanelLeftOpen aria-hidden="true" size={19} />
              ) : (
                <PanelLeftClose aria-hidden="true" size={19} />
              )}
              <span className="sidebar-collapse-label">{t("shell.sidebar.collapseSidebar")}</span>
            </button>
          </GlobalTooltip>
        </div>

        {railCollapsed && flyoutGroup ? (
          <SidebarFlyout
            activeEntryHref={activeEntryHref}
            anchorTop={flyoutTop}
            group={flyoutGroup}
            keyboardOpened={keyboardFlyoutKey === flyoutGroup.key}
            onDismiss={onDismissLayers}
            onNavigate={onDismissLayers}
            returnFocus={() => triggerRefs.current.get(flyoutGroup.key)?.focus()}
            staff={staff}
          />
        ) : null}
      </aside>
    </>
  );
}
