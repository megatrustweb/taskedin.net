"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { canOpenAdminRoute } from "../../lib/admin-route-access";
import { useAuth } from "../../lib/auth-context";
import { PermissionDenied } from "./permission-denied";

export function AdminRouteAccess({ children }: Readonly<{ children: ReactNode }>) {
  const { staff } = useAuth();
  const path = usePathname();
  return canOpenAdminRoute(staff, path) ? children : <PermissionDenied page />;
}
