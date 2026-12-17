"use client";

import { useEffect, useRef } from "react";

import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { dirtySectionSources, sameDirtySectionSources } from "./composition-drafts";
import type { CompositionEditorProps, CompositionState } from "./types";

export function useCompositionDirtyReporting({
  collectionDirtySource,
  drafts,
  locale,
  onDirtySectionsChange,
  sections
}: Readonly<{
  collectionDirtySource?: EditorDirtySource | null;
  drafts: CompositionState["drafts"];
  locale: "ar" | "en";
  onDirtySectionsChange: CompositionEditorProps["onDirtySectionsChange"];
  sections: CompositionState["sections"];
}>) {
  const callbackRef = useRef(onDirtySectionsChange);
  const reportedSourcesRef = useRef<readonly EditorDirtySource[]>([]);
  callbackRef.current = onDirtySectionsChange;

  useEffect(() => {
    const sectionSources = dirtySectionSources(sections, drafts, locale);
    const nextSources = collectionDirtySource
      ? [...sectionSources, collectionDirtySource]
      : sectionSources;
    if (sameDirtySectionSources(nextSources, reportedSourcesRef.current)) return;
    reportedSourcesRef.current = nextSources;
    callbackRef.current?.(nextSources);
  }, [collectionDirtySource, drafts, locale, sections]);
}
