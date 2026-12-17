"use client";

import { useRef, useState, type SetStateAction } from "react";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { isStructureConflict } from "./structure-shared";

export function useStructureForm<T>(initial: T, onEdit?: () => void) {
  const { t } = useAdminI18n();
  const baseline = useRef(initial);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminMessageKey | null>(null);
  const guard = useEditorNavigationGuard([
    {
      id: "site-structure",
      label: t("structure.content"),
      dirty: !sameEditorBaseline(value, baseline.current)
    }
  ]);
  const update = (next: SetStateAction<T>) => {
    onEdit?.();
    setError(null);
    setValue(next);
  };
  async function save<R>(operation: () => Promise<R>, onSaved: (result: R) => void) {
    if (busy) return;
    onEdit?.();
    setBusy(true);
    setError(null);
    try {
      const result = await operation();
      guard.permitNextNavigation();
      onSaved(result);
    } catch (reason) {
      setError(isStructureConflict(reason) ? "structure.conflict" : "structure.failed");
    } finally {
      setBusy(false);
    }
  }
  return { value, update, baseline: baseline.current, busy, error, setError, guard, save };
}
