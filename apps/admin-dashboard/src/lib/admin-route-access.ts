import { sidebarGroups, type SidebarEntry } from "../components/sidebar-config";
import { canAccessSidebarItem, hasPermission } from "./rbac";
import type { AuthenticatedStaff } from "./types";

function flatten(entries: SidebarEntry[]): SidebarEntry[] {
  return entries.flatMap((item) => [item, ...flatten(item.children ?? [])]);
}

const entries = flatten(sidebarGroups.flatMap((group) => group.items)).sort(
  (a, b) => b.href.length - a.href.length
);
const editorPaths: [RegExp, string[]][] = [
  [/^\/forms\/export$/u, ["forms.read", "forms.export"]],
  [/^\/odoo(?:\/|$)/u, ["odoo.read"]],
  [/^\/pages\/templates\/[^/]+$/u, ["templates.write"]],
  [/^\/pages\/blocks\/[^/]+$/u, ["blocks.write"]],
  [/^\/pages\/(?!blocks$|templates$)[^/]+$/u, ["pages.write"]],
  [/^\/features\/(?!categories$)[^/]+$/u, ["pages.write", "features.write"]],
  [/^\/blogs\/(?!categories$|tags$)[^/]+$/u, ["pages.write", "blog.write"]],
  [/^\/pricing\/plans\/[^/]+$/u, ["pricing.write"]],
  [/^\/popups\/(?:types\/)?(?!types$|leads$)[^/]+$/u, ["popups.write"]],
  [/^\/administration\/staff\/[^/]+$/u, ["staff.write"]],
  [/^\/site\/(navigation|footer)\/(new|[0-9a-f-]{36})$/iu, ["navigation.write"]],
  [/^\/system\/logs(?:\/|$)/u, ["system.read", "system.logs.read"]],
  [/^\/system\/backups(?:\/|$)/u, ["system.read", "system.backups.read"]],
  [/^\/system(?:\/|$)/u, ["system.read"]]
];

export function canOpenAdminRoute(staff: AuthenticatedStaff | null, pathname: string) {
  if (!staff) return false;
  const path = pathname.replace(/\/+$/u, "");
  const entry = entries.find((item) => path === item.href || path.startsWith(item.href + "/"));
  if (entry && !canAccessSidebarItem(staff, entry)) return false;
  const extra = editorPaths.find(([pattern]) => pattern.test(path));
  return !extra || extra[1].every((key) => hasPermission(staff, key));
}
