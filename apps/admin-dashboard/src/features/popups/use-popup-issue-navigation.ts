"use client";

import { useCallback } from "react";

import type { LocalizedFieldLanguage } from "../../components/localized-field";
import { useEditorTargetRegistry } from "../editor-safety/editor-target-registry";
import type { PopupEditorIssue } from "./popup-editor-errors";
import type { PopupInspectorSection } from "./popup-editor-form";
import { activatePopupElement } from "./popup-editor-targets";

export function usePopupIssueNavigation({
  setGlobalOpen,
  setInspectorOpen,
  setInspectorSection,
  setLanguage
}: {
  setGlobalOpen(open: boolean): void;
  setInspectorOpen(open: boolean): void;
  setInspectorSection(section: PopupInspectorSection): void;
  setLanguage(language: LocalizedFieldLanguage): void;
}) {
  const registry = useEditorTargetRegistry();
  return useCallback(
    async (issue: PopupEditorIssue) => {
      if (issue.section === "global") setGlobalOpen(true);
      else {
        setInspectorOpen(true);
        setInspectorSection(issue.section);
      }
      if (issue.language) setLanguage(issue.language);
      await waitForPopupPanel();
      if (await registry.activate(issue.fieldId, issue.language)) return;
      activatePopupElement(issue.fieldId);
    },
    [registry, setGlobalOpen, setInspectorOpen, setInspectorSection, setLanguage]
  );
}

async function waitForPopupPanel() {
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    } else setTimeout(resolve, 0);
  });
}
