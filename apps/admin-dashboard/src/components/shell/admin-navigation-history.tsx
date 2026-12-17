"use client";

import { createContext, useContext, useEffect, useState } from "react";

const CURRENT_ROUTE_KEY = "taskedin.admin.current-route";
const PREVIOUS_ROUTE_KEY = "taskedin.admin.previous-route";

const AdminNavigationHistoryContext = createContext<string | null>(null);

function restorableHref(value: string | null, currentHref: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value === currentHref) {
    return null;
  }

  try {
    const parsed = new URL(value, "https://admin.taskedin.local");
    if (parsed.origin !== "https://admin.taskedin.local" || parsed.pathname === "/login") {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function AdminNavigationHistoryProvider({
  children,
  currentHref
}: Readonly<{ children: React.ReactNode; currentHref: string }>) {
  const [previousHref, setPreviousHref] = useState<string | null>(null);

  useEffect(() => {
    const storedCurrent = window.sessionStorage.getItem(CURRENT_ROUTE_KEY);
    const candidate =
      storedCurrent && storedCurrent !== currentHref
        ? storedCurrent
        : window.sessionStorage.getItem(PREVIOUS_ROUTE_KEY);
    const nextPreviousHref = restorableHref(candidate, currentHref);

    if (storedCurrent && storedCurrent !== currentHref) {
      window.sessionStorage.setItem(PREVIOUS_ROUTE_KEY, storedCurrent);
    }
    window.sessionStorage.setItem(CURRENT_ROUTE_KEY, currentHref);
    setPreviousHref(nextPreviousHref);
  }, [currentHref]);

  return (
    <AdminNavigationHistoryContext.Provider value={previousHref}>
      {children}
    </AdminNavigationHistoryContext.Provider>
  );
}

export function usePreviousAdminHref() {
  return useContext(AdminNavigationHistoryContext);
}
