"use client";

import { usePathname } from "next/navigation";

import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { resolveAdminRouteSkeletonVariant } from "../../components/shell/admin-route-progress-core";

export function AdminRouteLoadingSkeleton({ href }: Readonly<{ href: string }>) {
  return <AdminContentSkeleton variant={resolveAdminRouteSkeletonVariant(href)} />;
}

export default function ProtectedLoading() {
  return <AdminRouteLoadingSkeleton href={usePathname()} />;
}
