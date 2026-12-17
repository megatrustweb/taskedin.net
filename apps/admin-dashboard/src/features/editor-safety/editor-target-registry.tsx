"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type EditorTargetLanguage = "ar" | "en";

export interface EditorTarget {
  activate(language?: EditorTargetLanguage): boolean | void | Promise<boolean | void>;
}

export interface EditorTargetRegistry {
  activate(targetId: string, language?: EditorTargetLanguage): Promise<boolean>;
  register(targetId: string, target: EditorTarget): () => void;
}

const EditorTargetContext = createContext<EditorTargetRegistry | null>(null);

export function createEditorTargetRegistry(): EditorTargetRegistry {
  const targets = new Map<string, EditorTarget>();

  return {
    async activate(targetId, language) {
      const target = targets.get(targetId);
      if (!target) return false;
      try {
        return (await target.activate(language)) !== false;
      } catch {
        return false;
      }
    },
    register(targetId, target) {
      targets.set(targetId, target);
      return () => {
        if (targets.get(targetId) === target) targets.delete(targetId);
      };
    }
  };
}

export function EditorTargetProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [registry] = useState(createEditorTargetRegistry);
  return <EditorTargetContext.Provider value={registry}>{children}</EditorTargetContext.Provider>;
}

export function useEditorTargetRegistry(): EditorTargetRegistry {
  const registry = useContext(EditorTargetContext);
  if (!registry) throw new Error("useEditorTargetRegistry requires EditorTargetProvider.");
  return registry;
}

export function useEditorTargetRegistration(targetId: string, target: EditorTarget | null): void {
  const registry = useContext(EditorTargetContext);
  useEffect(() => {
    if (!registry || !targetId || !target) return;
    return registry.register(targetId, target);
  }, [registry, target, targetId]);
}
