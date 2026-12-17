"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

import { useEditorTargetRegistry } from "../../editor-safety/editor-target-registry";
import { compositionIssueLanguage, resolveCompositionIssueTarget } from "./composition-issues";
import type { CompositionEditorProps, CompositionState, SectionEditorTab } from "./types";

export function useCompositionIssueNavigation({
  issueRequest,
  sections,
  setActiveTab,
  setSidebarMode,
  setSidebarOpen,
  setState
}: Readonly<{
  issueRequest: CompositionEditorProps["issueRequest"];
  sections: CompositionState["sections"];
  setActiveTab: Dispatch<SetStateAction<SectionEditorTab>>;
  setSidebarMode: Dispatch<SetStateAction<"sections" | "inspector">>;
  setSidebarOpen: Dispatch<SetStateAction<boolean>>;
  setState: Dispatch<SetStateAction<CompositionState>>;
}>) {
  const registry = useEditorTargetRegistry();
  const consumedTokenRef = useRef<number | null>(null);

  useEffect(() => {
    if (!issueRequest || consumedTokenRef.current === issueRequest.token) return;
    const section =
      sections.find((candidate) => candidate.id === issueRequest.issue.sectionId) ?? sections[0];
    if (!section) return;

    const target = resolveCompositionIssueTarget(issueRequest.issue, section);
    setState((current) => ({ ...current, selectedId: section.id }));
    setActiveTab(target.tab);
    setSidebarMode("inspector");
    setSidebarOpen(true);

    let active = true;
    void activateAfterRender(async () => {
      if (!active) return;
      // A partial save can reconcile the section list before these frames.
      // Only consume the request once the current inspector is ready.
      consumedTokenRef.current = issueRequest.token;
      const activated = await registry.activate(
        target.targetId,
        compositionIssueLanguage(issueRequest.issue)
      );
      if (!active) return;
      if (!activated) activateCompositionDomTarget(target.targetId);
      highlightCompositionSection(section.id);
    });
    return () => {
      active = false;
    };
  }, [issueRequest, registry, sections, setActiveTab, setSidebarMode, setSidebarOpen, setState]);
}

async function activateAfterRender(action: () => void | Promise<void>) {
  await nextFrame();
  await nextFrame();
  await action();
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
}

function activateCompositionDomTarget(targetId: string) {
  const target =
    document.getElementById(targetId) ?? document.getElementById("section-inspector-panel");
  if (!target) return;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  target.setAttribute("data-editor-error-highlight", "true");
}

function highlightCompositionSection(sectionId: string) {
  document
    .getElementById(`composition-section-${sectionId}`)
    ?.setAttribute("data-editor-error-highlight", "true");
}
