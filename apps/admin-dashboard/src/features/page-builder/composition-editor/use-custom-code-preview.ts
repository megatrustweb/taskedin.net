"use client";

import { useEffect, useState } from "react";

import {
  applyCustomCodePreviewCommand,
  initializeCustomCodePreviewStates,
  invalidateCustomCodePreview,
  reconcileCustomCodePreviewStates,
  type CustomCodePreviewCommand
} from "./custom-code-preview-state";
import type { SectionEditorSubject } from "./types";

export function useCustomCodePreview(sections: readonly SectionEditorSubject[]) {
  const [states, setStates] = useState(() => initializeCustomCodePreviewStates(sections));
  const [diagnostics, setDiagnostics] = useState<
    Record<string, { entries: string[]; instanceToken: string }>
  >({});

  useEffect(() => {
    setStates((current) => reconcileCustomCodePreviewStates(current, sections));
    const ids = new Set(sections.map((section) => section.id));
    setDiagnostics((current) =>
      Object.fromEntries(Object.entries(current).filter(([sectionId]) => ids.has(sectionId)))
    );
  }, [sections]);

  function clear(sectionId: string) {
    setDiagnostics((current) => {
      if (!current[sectionId]) return current;
      const next = { ...current };
      delete next[sectionId];
      return next;
    });
  }

  function command(sectionId: string, action: CustomCodePreviewCommand) {
    setStates((current) => applyCustomCodePreviewCommand(current, sectionId, action));
    clear(sectionId);
  }

  return {
    acceptDiagnostics(sectionId: string, instanceToken: string, entries: string[]) {
      if (states[sectionId]?.instanceToken !== instanceToken) return;
      setDiagnostics((current) => ({
        ...current,
        [sectionId]: { entries, instanceToken }
      }));
    },
    command,
    diagnosticsFor(sectionId: string) {
      const value = diagnostics[sectionId];
      return value && value.instanceToken === states[sectionId]?.instanceToken
        ? value.entries
        : undefined;
    },
    invalidate(sectionId: string) {
      setStates((current) => invalidateCustomCodePreview(current, sectionId));
      clear(sectionId);
    },
    states
  };
}
