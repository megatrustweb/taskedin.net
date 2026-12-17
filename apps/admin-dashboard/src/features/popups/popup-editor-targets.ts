"use client";

import { useEffect } from "react";

import { useEditorTargetRegistry } from "../editor-safety/editor-target-registry";

const staticPopupTargetIds = [
  "popup-global-settings",
  "popup-type",
  "popup-target-mode",
  "popup-target-pages",
  "popup-delay",
  "popup-scroll-percent",
  "popup-priority",
  "popup-shared-media",
  "popup-media-ar",
  "popup-media-en",
  "popup-cta-destination",
  "popup-cta-new-tab"
] as const;

export function usePopupStaticTargets() {
  const registry = useEditorTargetRegistry();
  useEffect(() => {
    const unregister = staticPopupTargetIds.map((targetId) =>
      registry.register(targetId, { activate: () => activatePopupElement(targetId) })
    );
    return () => unregister.forEach((remove) => remove());
  }, [registry]);
}

export function activatePopupElement(fieldId: string): boolean {
  const target = document.getElementById(fieldId);
  if (!target) return false;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  target.setAttribute("data-editor-error-highlight", "true");
  if (!reducedMotion) {
    window.setTimeout(() => target.removeAttribute("data-editor-error-highlight"), 1_800);
  }
  return true;
}
