"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { LocalizedFieldLanguage } from "./localized-field";

type LanguageSelection = Readonly<{ language: LocalizedFieldLanguage }>;
export const PreviewFieldLanguage = createContext<LanguageSelection | undefined>(undefined);

// A local language choice lasts until the next toolbar or history selection.
// Keep editors mounted so that changing language never discards pending edits.
export function useFieldLanguage(initial: LocalizedFieldLanguage) {
  const preview = useContext(PreviewFieldLanguage);
  const [choice, setChoice] = useState({ preview, language: preview?.language ?? initial });
  const select = useCallback(
    (language: LocalizedFieldLanguage) => setChoice({ preview, language }),
    [preview]
  );
  return [
    preview && preview !== choice.preview ? preview.language : choice.language,
    select
  ] as const;
}
