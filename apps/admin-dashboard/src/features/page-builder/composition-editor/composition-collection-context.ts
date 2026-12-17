"use client";

import { createContext } from "react";

import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";

export const CompositionCollectionContext = createContext<{
  setDirtySource: (source: EditorDirtySource | null) => void;
  refreshPreview: () => void;
} | null>(null);
