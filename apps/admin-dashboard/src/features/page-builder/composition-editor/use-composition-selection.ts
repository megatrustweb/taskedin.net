"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction
} from "react";

import { getSectionEditorTabs } from "../section-editors/registry";
import { nextPreviewFocusRequest, type PreviewFocusRequest } from "./preview-focus-request";
import type {
  CompositionEditorProps,
  CompositionState,
  SectionEditorSubject,
  SectionEditorTab
} from "./types";
import { useCompositionIssueNavigation } from "./use-composition-issue-navigation";

export function useCompositionSelection({
  initialSidebarMode,
  issueRequest,
  sections,
  setState
}: Readonly<{
  initialSidebarMode: "sections" | "inspector";
  issueRequest: CompositionEditorProps["issueRequest"];
  sections: CompositionState["sections"];
  setState: Dispatch<SetStateAction<CompositionState>>;
}>) {
  const [activeTab, setActiveTab] = useState<SectionEditorTab>("content");
  const [sidebarMode, setSidebarMode] = useState<"sections" | "inspector">(initialSidebarMode);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [focusRequest, setFocusRequest] = useState<PreviewFocusRequest | null>(null);
  const focusRequestTokenRef = useRef(0);

  useEffect(() => {
    if (initialSidebarMode === "inspector") setSidebarMode("inspector");
  }, [initialSidebarMode]);

  useCompositionIssueNavigation({
    issueRequest,
    sections,
    setActiveTab,
    setSidebarMode,
    setSidebarOpen,
    setState
  });

  const openInspector = useCallback(
    (section: SectionEditorSubject, focusPreview = false) => {
      if (focusPreview) {
        const request = nextPreviewFocusRequest(section.id, focusRequestTokenRef.current);
        focusRequestTokenRef.current = request.token;
        setFocusRequest(request);
      }
      setState((current) => ({ ...current, selectedId: section.id }));
      setActiveTab(getSectionEditorTabs(section)[0] ?? "advanced");
      setSidebarMode("inspector");
      setSidebarOpen(true);
    },
    [setState]
  );

  return {
    activeTab,
    focusRequest,
    openInspector,
    setActiveTab,
    setSidebarMode,
    setSidebarOpen,
    sidebarMode,
    sidebarOpen
  };
}
