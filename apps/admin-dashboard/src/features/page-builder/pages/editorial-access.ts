import type { AuthenticatedStaff } from "../../../lib/types";
import { hasPermission } from "../../../lib/rbac";
import type { PageListScope } from "./editorial-paths";

export function pageListAccess(staff: AuthenticatedStaff | null, scope: PageListScope) {
  const domain = scope === "features" ? "features" : "blog";
  const access = (action: string) =>
    hasPermission(staff, "pages." + action) &&
    (scope === "general" || hasPermission(staff, domain + "." + action));
  const canCreate = access("write");
  return {
    canCreate,
    canPublish: access("publish"),
    canDelete: canCreate && access("delete"),
    canAddFeature: canCreate && hasPermission(staff, "features.write"),
    canAddBlog: canCreate && hasPermission(staff, "blog.write")
  };
}
