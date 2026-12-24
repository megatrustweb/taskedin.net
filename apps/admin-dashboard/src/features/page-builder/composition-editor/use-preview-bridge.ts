"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import type {
  PublicFeatureCategory,
  PublicMedia,
  PublicPopupCampaign
} from "@taskedin/shared-types-validation";

import type {
  CompositionOwner,
  EditorLanguage,
  PreviewWidgetLayout,
  SectionEditorSubject
} from "./types";
import type { CustomCodePreviewStates } from "./custom-code-preview-state";
import { toPreviewPage } from "./preview-context";

import { parsePreviewMessage, type PreviewSectionAction } from "./preview-messages";

export {
  parsePreviewMessage,
  previewMessageTypes,
  type PreviewSectionAction
} from "./preview-messages";
export { toPreviewPage };
export { notifyPreviewParentReady, restartPreviewFrameHandshake } from "./preview-frame-handshake";

export type AdminPreviewMode = "composition" | "popup" | "thumbnail";
export type PreviewColorScheme = "light" | "dark" | "system";
type PageAdminPreviewMode = Exclude<AdminPreviewMode, "popup">;

export interface PreviewCapabilities {
  add: boolean;
  delete: boolean;
  duplicate: boolean;
  reorder: boolean;
  visibility: boolean;
}

export interface PreviewPayload {
  featureCategories?: PublicFeatureCategory[];
  adminLocale: EditorLanguage;
  colorScheme: PreviewColorScheme;
  capabilities?: PreviewCapabilities;
  language: EditorLanguage;
  media: PublicMedia[];
  mode: PageAdminPreviewMode;
  page: ReturnType<typeof toPreviewPage>;
  selectedWidgetId?: string;
  viewportHeight: number;
}

export interface PopupPreviewPayload {
  adminLocale: EditorLanguage;
  colorScheme: PreviewColorScheme;
  language: EditorLanguage;
  media: PublicMedia[];
  mode: "popup";
  popup: PublicPopupCampaign;
  viewportHeight: number;
}

export function buildPreviewPayload({
  adminLocale,
  colorScheme,
  language,
  media,
  mode = "composition",
  owner,
  sections,
  selectedSectionId,
  viewportHeight,
  capabilities,
  customCodePreview = {}
}: Readonly<{
  adminLocale: EditorLanguage;
  colorScheme: PreviewColorScheme;
  language: EditorLanguage;
  media: PublicMedia[];
  mode?: PageAdminPreviewMode;
  owner: CompositionOwner;
  sections: readonly SectionEditorSubject[];
  selectedSectionId?: string;
  viewportHeight: number;
  capabilities?: PreviewCapabilities;
  customCodePreview?: CustomCodePreviewStates;
}>): PreviewPayload {
  return {
    adminLocale,
    colorScheme,
    language,
    capabilities,
    media,
    mode,
    page: toPreviewPage(owner, sections, mode === "composition" ? customCodePreview : undefined),
    selectedWidgetId: selectedSectionId,
    viewportHeight
  };
}

export function usePreviewBridge({
  iframeRef,
  origin,
  onError,
  onHeight,
  onReady,
  onSelect,
  onAction,
  onReorder,
  onPreviewMove,
  customCodePreview = {},
  selectedSectionId = "",
  onCustomCodeDiagnostics
}: Readonly<{
  iframeRef: RefObject<HTMLIFrameElement | null>;
  origin: string;
  onError: () => void;
  onHeight: (
    height: number,
    layouts: Record<string, PreviewWidgetLayout>,
    viewportWidth?: number
  ) => void;
  onReady: (documentTime?: number) => void;
  onSelect: (sectionId: string) => void;
  onAction?: (sectionId: string, action: PreviewSectionAction) => void;
  onPreviewMove?: (activeId: string, overId: string) => void;
  onReorder?: (activeId: string, overId: string) => void;
  customCodePreview?: CustomCodePreviewStates;
  selectedSectionId?: string;
  onCustomCodeDiagnostics?: (sectionId: string, instanceToken: string, entries: string[]) => void;
}>) {
  const handlers = useMemo(
    () => ({
      onAction,
      onCustomCodeDiagnostics,
      onError,
      onHeight,
      onReady,
      onReorder,
      onPreviewMove,
      onSelect
    }),
    [
      onAction,
      onCustomCodeDiagnostics,
      onError,
      onHeight,
      onReady,
      onReorder,
      onPreviewMove,
      onSelect
    ]
  );
  const diagnosticsRef = useRef<{ entries: string[]; sectionId: string; token: string }>({
    entries: [],
    sectionId: "",
    token: ""
  });
  useLayoutEffect(() => {
    if (origin === "null") return;
    const receive = (event: MessageEvent<unknown>) => {
      const runtime = customCodePreview[selectedSectionId];
      if (
        diagnosticsRef.current.sectionId !== selectedSectionId ||
        diagnosticsRef.current.token !== (runtime?.instanceToken ?? "")
      ) {
        diagnosticsRef.current = {
          entries: [],
          sectionId: selectedSectionId,
          token: runtime?.instanceToken ?? ""
        };
      }
      const parsed = parsePreviewMessage(event, {
        origin,
        source: iframeRef.current?.contentWindow ?? null,
        customCode: runtime
          ? {
              acceptedCount: diagnosticsRef.current.entries.length,
              preview: customCodePreview,
              selectedSectionId
            }
          : undefined
      });
      if (!parsed) return;
      if (parsed.type === "ready") handlers.onReady(parsed.documentTime);
      if (parsed.type === "error") handlers.onError();
      if (parsed.type === "select") handlers.onSelect(parsed.sectionId);
      if (parsed.type === "action") handlers.onAction?.(parsed.sectionId, parsed.action);
      if (parsed.type === "sort") handlers.onPreviewMove?.(parsed.activeId, parsed.overId);
      if (parsed.type === "reorder") handlers.onReorder?.(parsed.activeId, parsed.overId);
      if (parsed.type === "height")
        handlers.onHeight(parsed.height, parsed.layouts, parsed.viewportWidth);
      if (parsed.type === "custom-code-diagnostic") {
        diagnosticsRef.current.entries.push(parsed.message);
        handlers.onCustomCodeDiagnostics?.(parsed.sectionId, parsed.instanceToken, [
          ...diagnosticsRef.current.entries
        ]);
      }
      if (parsed.type === "wheel-release") {
        window.scrollBy({ behavior: "instant", top: parsed.deltaY });
      }
    };
    const activateTab = (event: Event) => {
      const index: unknown = (event as CustomEvent).detail;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= 8) return;
      iframeRef.current?.contentWindow?.postMessage(
        { type: "taskedin:preview-solution-tab", index, widgetId: selectedSectionId },
        origin
      );
    };
    window.addEventListener("message", receive);
    if (selectedSectionId) window.addEventListener("taskedin:preview-solution-tab", activateTab);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("taskedin:preview-solution-tab", activateTab);
    };
  }, [customCodePreview, handlers, iframeRef, origin, selectedSectionId]);

  return useCallback(
    (message: unknown) => {
      if (origin !== "null") iframeRef.current?.contentWindow?.postMessage(message, origin);
    },
    [iframeRef, origin]
  );
}
