"use client";

import { useEffect, useRef } from "react";

import type { AdminEditorIssue } from "../../features/editor-safety/editor-issues";
import { useEditorTargetRegistry } from "../../features/editor-safety/editor-target-registry";

export interface PageIssueRequest {
  issue: AdminEditorIssue;
  token: number;
}

export function usePageIssueNavigation(
  formId: string,
  request: PageIssueRequest | null | undefined
) {
  const registry = useEditorTargetRegistry();
  const consumedTokenRef = useRef<number | null>(null);

  useEffect(() => {
    if (!request || consumedTokenRef.current === request.token) return;
    consumedTokenRef.current = request.token;
    const panel = request.issue.panel;
    if (panel === "basic" || panel === "search" || panel === "social" || panel === "blog") {
      const disclosure = document.getElementById(`${formId}-${panel}-panel`);
      if (disclosure instanceof HTMLDetailsElement) {
        disclosure.open = true;
        let ancestor = disclosure.parentElement?.closest("details");
        while (ancestor) {
          ancestor.open = true;
          ancestor = ancestor.parentElement?.closest("details");
        }
      }
    }
    let active = true;
    void waitForPageField().then(async () => {
      if (!active) return;
      const activated = request.issue.fieldId
        ? await registry.activate(request.issue.fieldId, request.issue.language)
        : false;
      if (!active || activated) return;
      activatePageFallback(request.issue.fieldId, `${formId}-${panel ?? "basic"}-panel`);
    });
    return () => {
      active = false;
    };
  }, [formId, registry, request]);
}

function waitForPageField() {
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
}

function activatePageFallback(fieldId: string | undefined, panelId: string) {
  const target =
    (fieldId ? document.getElementById(fieldId) : null) ?? document.getElementById(panelId);
  if (!target) return;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  target.setAttribute("data-editor-error-highlight", "true");
}
