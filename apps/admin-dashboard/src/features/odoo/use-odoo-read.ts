"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";

export function useOdooRead<T>(load: () => Promise<T>) {
  const { staff } = useAuth();
  const canRead = hasPermission(staff, "odoo.read");
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{
    owner: string;
    request: typeof load;
    attempt: number;
    data?: T;
    error?: unknown;
  }>();
  const owner = staff?.id;
  useEffect(() => {
    if (!canRead || !owner) return;
    let current = true;
    void load().then(
      (data) => {
        if (current) setResponse({ owner, request: load, attempt, data });
      },
      (error) => {
        if (current) setResponse({ owner, request: load, attempt, error });
      }
    );
    return () => {
      current = false;
    };
  }, [attempt, canRead, load, owner]);

  const latest =
    canRead &&
    response?.owner === owner &&
    response?.request === load &&
    response.attempt === attempt
      ? response
      : undefined;
  return {
    canRead,
    data: latest?.data,
    error: latest?.error,
    reload: () => setAttempt((value) => value + 1)
  };
}
