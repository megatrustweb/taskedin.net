import {
  dashboardSidebarEntry,
  sidebarGroups,
  type SidebarEntry,
  type SidebarGroup
} from "../sidebar-config";
import type { AdminTranslator } from "../../i18n/translator";

export interface SidebarLocation {
  activeEntry: SidebarEntry | null;
  activeAncestors: SidebarEntry[];
  activeGroup: SidebarGroup | null;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

function matchScore(entry: SidebarEntry, pathname: string, searchParams: URLSearchParams) {
  const target = new URL(entry.href, "https://admin.taskedin.test");
  const pathMatches = pathname === target.pathname || pathname.startsWith(`${target.pathname}/`);

  if (!pathMatches) return -1;

  for (const [key, value] of target.searchParams) {
    if (searchParams.get(key) !== value) return -1;
  }

  return target.pathname.length + Array.from(target.searchParams).length * 1000;
}

function flattenEntries(
  entries: SidebarEntry[],
  ancestors: SidebarEntry[] = []
): { entry: SidebarEntry; ancestors: SidebarEntry[] }[] {
  return entries.flatMap((entry) => [
    { entry, ancestors },
    ...flattenEntries(entry.children ?? [], [...ancestors, entry])
  ]);
}

export function resolveSidebarLocation(
  pathname: string,
  searchParams: URLSearchParams
): SidebarLocation {
  const activePath = pathname
    .replace(/^\/site\/navigation(?=\/|$)/, "/site/header")
    .replace(
      /^\/settings\/(?=branding$|site$|external-links$|seo$|sitemap$|robots$|analytics$)/,
      "/general/"
    );
  const candidates = [
    {
      entry: dashboardSidebarEntry,
      ancestors: [] as SidebarEntry[],
      group: null as SidebarGroup | null
    },
    ...sidebarGroups.flatMap((group) =>
      flattenEntries(group.items).map(({ entry, ancestors }) => ({ entry, ancestors, group }))
    )
  ];
  const active = candidates
    .map((candidate) => ({
      ...candidate,
      score: matchScore(candidate.entry, activePath, searchParams)
    }))
    .filter((candidate) => candidate.score >= 0)
    .sort((left, right) => right.score - left.score)[0];

  return active
    ? {
        activeEntry: active.entry,
        activeAncestors: active.ancestors,
        activeGroup: active.group
      }
    : { activeEntry: null, activeAncestors: [], activeGroup: null };
}

export function buildAdminBreadcrumbs(
  location: SidebarLocation,
  translate: AdminTranslator["t"]
): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [
    { label: translate("shell.breadcrumb.admin"), href: "/dashboard" }
  ];

  if (location.activeGroup) crumbs.push({ label: translate(location.activeGroup.labelKey) });

  for (const ancestor of location.activeAncestors) {
    crumbs.push({ label: translate(ancestor.labelKey), href: ancestor.href });
  }

  if (location.activeEntry) {
    crumbs.push({
      label: translate(location.activeEntry.labelKey),
      ...(location.activeEntry.href === "/dashboard" ? {} : { href: location.activeEntry.href })
    });
  }

  return crumbs;
}
