import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";

import type { SectionEditorSubject } from "./types";

export interface CustomCodePreviewState {
  executeJavaScript: boolean;
  instanceToken: string;
}

export type CustomCodePreviewStates = Record<string, CustomCodePreviewState>;
export type CustomCodePreviewCommand = "run" | "stop" | "reload" | "reset_to_saved";
export type CustomCodePreviewTokenFactory = () => string;

// New drafts reach the canvas before the hook issues their first sandbox token.
export function hasPendingCustomCodePreview(
  sections: readonly SectionEditorSubject[],
  states: CustomCodePreviewStates | undefined
): boolean {
  return sections.some(
    (section) => section.rendererKey === CUSTOM_CODE_RENDERER_KEY && !states?.[section.id]
  );
}

export function initializeCustomCodePreviewStates(
  sections: readonly SectionEditorSubject[],
  createToken: CustomCodePreviewTokenFactory = browserPreviewToken
): CustomCodePreviewStates {
  return reconcileCustomCodePreviewStates({}, sections, createToken);
}

export function reconcileCustomCodePreviewStates(
  current: CustomCodePreviewStates,
  sections: readonly SectionEditorSubject[],
  createToken: CustomCodePreviewTokenFactory = browserPreviewToken
): CustomCodePreviewStates {
  return Object.fromEntries(
    sections.flatMap((section) => {
      if (section.rendererKey !== CUSTOM_CODE_RENDERER_KEY) return [];
      return [
        [
          section.id,
          current[section.id] ?? {
            executeJavaScript: false,
            instanceToken: createToken()
          }
        ]
      ];
    })
  );
}

export function invalidateCustomCodePreview(
  current: CustomCodePreviewStates,
  sectionId: string,
  createToken: CustomCodePreviewTokenFactory = browserPreviewToken
): CustomCodePreviewStates {
  if (!current[sectionId]) return current;
  return {
    ...current,
    [sectionId]: { executeJavaScript: false, instanceToken: createToken() }
  };
}

export function applyCustomCodePreviewCommand(
  current: CustomCodePreviewStates,
  sectionId: string,
  command: CustomCodePreviewCommand,
  createToken: CustomCodePreviewTokenFactory = browserPreviewToken
): CustomCodePreviewStates {
  const state = current[sectionId];
  if (!state) return current;
  const executeJavaScript =
    command === "run" ? true : command === "reload" ? state.executeJavaScript : false;
  return {
    ...current,
    [sectionId]: { executeJavaScript, instanceToken: createToken() }
  };
}

function browserPreviewToken(): string {
  const crypto = globalThis.crypto;
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Some local preview origins expose getRandomValues but not randomUUID.
  // Keep the receiver's strict UUIDv4 contract and fresh entropy on every run.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20)
  ].join("-");
}
