"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AuthenticatedStaff } from "../../lib/types";
import { canAccessSidebarItem } from "../../lib/rbac";
import { GlobalTooltip } from "../global-tooltip";
import type { SidebarEntry } from "../sidebar-config";

function entryContainsHref(item: SidebarEntry, href: string | null): boolean {
  if (!href) return false;
  return (
    item.href === href || Boolean(item.children?.some((child) => entryContainsHref(child, href)))
  );
}

function SidebarEntryContent({
  item,
  allowed
}: Readonly<{ item: SidebarEntry; allowed: boolean }>) {
  const { t } = useAdminI18n();
  const Icon = item.icon;

  return (
    <>
      {Icon ? <Icon aria-hidden="true" className="sidebar-child-icon" size={16} /> : null}
      <span>{t(item.labelKey)}</span>
      {!allowed && item.phase ? (
        <span className="badge sidebar-phase-badge">{item.phase}</span>
      ) : null}
    </>
  );
}

export function SidebarChildLink({
  item,
  active,
  staff,
  onNavigate
}: Readonly<{
  item: SidebarEntry;
  active: boolean;
  staff: AuthenticatedStaff;
  onNavigate: () => void;
}>) {
  const { direction, t } = useAdminI18n();
  const allowed = canAccessSidebarItem(staff, item);

  return allowed ? (
    <Link
      aria-current={active ? "page" : undefined}
      className={`sidebar-child-link${active ? " active" : ""}`}
      data-sidebar-flyout-link=""
      href={item.href}
      onClick={onNavigate}
    >
      <SidebarEntryContent allowed={allowed} item={item} />
    </Link>
  ) : (
    <GlobalTooltip
      content={
        item.phase
          ? t("shell.sidebar.deferredPhase", { phase: item.phase })
          : t("shell.sidebar.notPermitted")
      }
      placement={direction === "rtl" ? "left" : "right"}
    >
      <span aria-disabled="true" className="sidebar-child-link disabled" tabIndex={0}>
        <SidebarEntryContent allowed={allowed} item={item} />
      </span>
    </GlobalTooltip>
  );
}

function SidebarParentEntry({
  activeEntryHref,
  expanded,
  item,
  onNavigate,
  onToggle,
  staff
}: Readonly<{
  activeEntryHref: string | null;
  expanded: boolean;
  item: SidebarEntry;
  onNavigate: () => void;
  onToggle: () => void;
  staff: AuthenticatedStaff;
}>) {
  const { direction, t } = useAdminI18n();
  const allowed = canAccessSidebarItem(staff, item);
  const active = activeEntryHref === item.href;
  const branchActive = entryContainsHref(item, activeEntryHref);
  const panelId = `sidebar-entry-panel-${item.href.replace(/[^a-z0-9]+/gi, "-")}`;
  const linkClassName = `sidebar-child-link sidebar-parent-link${active ? " active" : ""}${!active && branchActive ? " active-branch" : ""}`;
  const parentContent = <SidebarEntryContent allowed={allowed} item={item} />;

  return (
    <section className="sidebar-nested-entry">
      <div className={`sidebar-nested-row${active ? " active" : ""}`}>
        {allowed ? (
          <Link
            aria-current={active ? "page" : undefined}
            className={linkClassName}
            data-sidebar-flyout-link=""
            href={item.href}
            onClick={onNavigate}
          >
            {parentContent}
          </Link>
        ) : (
          <GlobalTooltip
            content={
              item.phase
                ? t("shell.sidebar.deferredPhase", { phase: item.phase })
                : t("shell.sidebar.notPermitted")
            }
            placement={direction === "rtl" ? "left" : "right"}
          >
            <span aria-disabled="true" className={`${linkClassName} disabled`} tabIndex={0}>
              {parentContent}
            </span>
          </GlobalTooltip>
        )}
        <button
          aria-controls={panelId}
          aria-expanded={expanded}
          aria-label={t(expanded ? "shell.sidebar.collapseEntry" : "shell.sidebar.expandEntry", {
            label: t(item.labelKey)
          })}
          className="sidebar-nested-toggle"
          onClick={onToggle}
          type="button"
        >
          <ChevronDown
            aria-hidden="true"
            className={`sidebar-nested-chevron${expanded ? " rotated" : ""}`}
            size={15}
          />
        </button>
      </div>
      <div
        aria-hidden={!expanded}
        className={`sidebar-nested-panel${expanded ? " open" : ""}`}
        id={panelId}
      >
        <div className="sidebar-nested-inner">
          <SidebarEntryList
            activeEntryHref={activeEntryHref}
            items={item.children ?? []}
            onNavigate={onNavigate}
            staff={staff}
          />
        </div>
      </div>
    </section>
  );
}

export function SidebarEntryList({
  activeEntryHref,
  items,
  onNavigate,
  staff
}: Readonly<{
  activeEntryHref: string | null;
  items: SidebarEntry[];
  onNavigate: () => void;
  staff: AuthenticatedStaff;
}>) {
  const activeParentHref =
    items.find((item) => item.children?.length && entryContainsHref(item, activeEntryHref))?.href ??
    null;
  const [openParentHref, setOpenParentHref] = useState<string | null>(activeParentHref);

  useEffect(() => {
    if (activeParentHref) setOpenParentHref(activeParentHref);
  }, [activeEntryHref, activeParentHref]);

  return items.map((item) =>
    item.children?.length ? (
      <SidebarParentEntry
        activeEntryHref={activeEntryHref}
        expanded={openParentHref === item.href}
        item={item}
        key={item.href}
        onNavigate={onNavigate}
        onToggle={() => setOpenParentHref((current) => (current === item.href ? null : item.href))}
        staff={staff}
      />
    ) : (
      <SidebarChildLink
        active={activeEntryHref === item.href}
        item={item}
        key={item.href}
        onNavigate={onNavigate}
        staff={staff}
      />
    )
  );
}
