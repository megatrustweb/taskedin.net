"use client";

import { useCallback, useState } from "react";

import type { AdminTranslator } from "../../i18n/translator";
import {
  readPopupEditorFailure,
  readPopupTargetConflicts,
  type PopupEditorFailure
} from "./popup-editor-errors";
import type { PopupTargetConflict } from "./types";

export function usePopupEditorFailure(translator: AdminTranslator) {
  const [failure, setFailure] = useState<PopupEditorFailure | null>(null);
  const [serverConflicts, setServerConflicts] = useState<PopupTargetConflict[]>([]);
  const clearFailure = useCallback(() => {
    setFailure(null);
    setServerConflicts([]);
  }, []);
  const consumeError = useCallback(
    (reason: unknown, operation: string) => {
      setFailure(readPopupEditorFailure(reason, operation, translator));
      setServerConflicts(readPopupTargetConflicts(reason));
    },
    [translator]
  );
  return {
    clearFailure,
    consumeError,
    failure,
    serverConflicts,
    setFailure,
    setServerConflicts
  };
}
