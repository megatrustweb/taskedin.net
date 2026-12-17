"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { BreadcrumbItem } from "./sidebar-navigation";

const PageBreadcrumbContext = createContext<readonly BreadcrumbItem[]>([]);

export function PageBreadcrumbProvider({
  breadcrumbs,
  children
}: Readonly<{ breadcrumbs: readonly BreadcrumbItem[]; children: ReactNode }>) {
  return (
    <PageBreadcrumbContext.Provider value={breadcrumbs}>{children}</PageBreadcrumbContext.Provider>
  );
}

export function usePageBreadcrumbs() {
  return useContext(PageBreadcrumbContext);
}
