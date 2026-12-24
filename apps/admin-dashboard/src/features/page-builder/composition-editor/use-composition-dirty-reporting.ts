"use client";

import { useLayoutEffect, useRef } from "react";

import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { dirtySectionSources, sameDirtySectionSources } from "./composition-drafts";
import type { CompositionEditorProps, CompositionState } from "./types";

export function useCompositionDirtyReporting({
  collectionDirtySource,
  drafts,
  structureLabel,
  locale,
  onDirtySectionsChange,
  sections
}: Readonly<{
  collectionDirtySource?: EditorDirtySource | null;
  structureLabel?: string;
  drafts: CompositionState["drafts"];
  locale: "ar" | "en";
  onDirtySectionsChange: CompositionEditorProps["onDirtySectionsChange"];
  sections: CompositionState["sections"];
}>) {
  const callbackRef = useRef(onDirtySectionsChange);
  const reportedSourcesRef = useRef<readonly EditorDirtySource[]>([]);
  callbackRef.current = onDirtySectionsChange;

  // Arm the exit guard before the next keyboard event after the first draft.
  useLayoutEffect(() => {
    const sectionSources = [...dirtySectionSources(sections, drafts, locale)];
    if (structureLabel)
      sectionSources.push({ dirty: true, id: "section:structure", label: structureLabel });
    const nextSources = collectionDirtySource
      ? [...sectionSources, collectionDirtySource]
      : sectionSources;
    if (sameDirtySectionSources(nextSources, reportedSourcesRef.current)) return;
    reportedSourcesRef.current = nextSources;
    callbackRef.current?.(nextSources);
  }, [collectionDirtySource, drafts, locale, sections, structureLabel]);
}
