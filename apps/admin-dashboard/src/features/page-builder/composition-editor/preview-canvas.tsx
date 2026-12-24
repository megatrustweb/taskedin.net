"use client";

import { Layers, ZoomIn, ZoomOut } from "lucide-react";
import "./editor-layout.css";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject
} from "react";

import type { SectionMove } from "./use-section-drag";
import {
  minimumZoom,
  maximumZoom,
  PreviewViewportSwitcher,
  usePreviewViewport
} from "./preview-viewport-switcher";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { PreviewDevice } from "./preview-viewports";
import { PreviewDimensions } from "./preview-dimensions";
import { usePreviewUrl } from "./preview-origin";
import { PreviewFrameFailure, usePreviewFrameRecovery } from "./preview-frame-recovery";
import {
  resolveVisualPreviewViewport,
  type VisualPreviewScrollDirection
} from "../../../lib/visual-preview-motion";
import { EditorIconButton } from "./section-list";
import type { PreviewFocusRequest } from "./preview-focus-request";
import { usePreviewScroll } from "./use-preview-scroll";
import { useCategoryPreview } from "./use-category-preview";
import {
  buildPreviewPayload,
  previewMessageTypes,
  restartPreviewFrameHandshake,
  usePreviewBridge,
  type PreviewSectionAction
} from "./use-preview-bridge";
import type { CompositionOwner, EditorLanguage, SectionEditorSubject } from "./types";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import { useFixedEditorToolbar } from "./use-fixed-editor-toolbar";
import { hasPendingCustomCodePreview } from "./custom-code-preview-state";
import type { CustomCodePreviewStates } from "./custom-code-preview-state";
import {
  PreviewToolbarControls,
  usePreviewAppearance,
  type PreviewAppearanceMessages
} from "./preview-appearance-control";

export function PreviewCanvas({
  boundaryRef,
  media,
  capabilities,
  collectionRevision = 0,
  customCodePreview,
  focusRequest = null,
  historyControls,
  languageRequest,
  initialLanguage,
  onLanguageChange,
  onOpenSidebar,
  onAction,
  onCustomCodeDiagnostics,
  onSelect,
  listMove,
  onPreviewMove,
  onReorder,
  owner,
  previewBaseUrl,
  sections,
  selectedId,
  subtitle,
  title
}: Readonly<{
  boundaryRef: RefObject<HTMLElement | null>;
  media: PublicMedia[];
  capabilities?: {
    add: boolean;
    delete: boolean;
    duplicate: boolean;
    reorder: boolean;
    visibility: boolean;
  };
  collectionRevision?: number;
  customCodePreview?: CustomCodePreviewStates;
  focusRequest?: PreviewFocusRequest | null;
  historyControls?: ReactNode;
  languageRequest?: { language: EditorLanguage };
  initialLanguage?: EditorLanguage;
  onLanguageChange?: (language: EditorLanguage) => void;
  onOpenSidebar?: () => void;
  onAction?: (sectionId: string, action: PreviewSectionAction) => void;
  onCustomCodeDiagnostics?: (sectionId: string, instanceToken: string, entries: string[]) => void;
  onSelect: (sectionId: string) => void;
  listMove?: SectionMove | null;
  onPreviewMove?: (activeId: string, overId: string) => void;
  onReorder?: (activeId: string, overId: string) => void;
  owner: CompositionOwner;
  previewBaseUrl: string;
  sections: SectionEditorSubject[];
  selectedId: string;
  subtitle: string;
  title: string;
}>) {
  const { direction, locale, t } = useOptionalAdminI18n();
  const categoryPreview = useCategoryPreview(sections, owner.id, collectionRevision);
  const { colorScheme, selection: appearanceSelection, setSelection } = usePreviewAppearance();
  const blockKey =
    sections.length === 1 && sections[0]?.ownerKind === "block" ? sections[0].blockKey : undefined;
  const [language, setLanguage] = useState<EditorLanguage>(
    initialLanguage ?? (blockKey ? locale : "en")
  );
  const iframeUrl = usePreviewUrl(previewBaseUrl, locale, collectionRevision, blockKey);
  useEffect(() => {
    if (languageRequest) setLanguage(languageRequest.language);
  }, [languageRequest]);
  const [frame, dispatchFrame] = usePreviewFrameRecovery(iframeUrl);
  const { ready } = frame;
  const { selectedViewport, scrollerRef, zoom, selectViewport, adjustZoom } = usePreviewViewport();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const directionRef = useRef<VisualPreviewScrollDirection>("down");
  const windowScrollRef = useRef(0);
  const { focusClearance, mode, placeholderStyle, toolbarRef, toolbarStyle } =
    useFixedEditorToolbar(boundaryRef);
  const iframeOrigin = useMemo(() => new URL(iframeUrl).origin, [iframeUrl]);
  const appearanceMessages: PreviewAppearanceMessages = {
    menuLabel: t("pageBuilder.preview.appearance.menu"),
    optionLabels: {
      admin: t("pageBuilder.preview.appearance.followAdmin"),
      light: t("pageBuilder.preview.appearance.light"),
      dark: t("pageBuilder.preview.appearance.dark")
    },
    triggerLabel: (mode) => t("pageBuilder.preview.appearance.trigger", { mode })
  };

  const { previewHeight, receiveHeight, rememberViewport } = usePreviewScroll({
    stageRef,
    focusClearance,
    focusRequest,
    ready,
    width: selectedViewport.width,
    zoom
  });
  const post = usePreviewBridge({
    iframeRef,
    origin: iframeOrigin,
    onError: () => dispatchFrame({ type: "error" }),
    onHeight: receiveHeight,
    onReady: () => dispatchFrame({ type: "ready" }),
    onSelect,
    onAction,
    onPreviewMove,
    onReorder,
    customCodePreview,
    selectedSectionId: selectedId,
    onCustomCodeDiagnostics
  });

  const postPreview = useCallback(() => {
    if (hasPendingCustomCodePreview(sections, customCodePreview)) return;
    post({
      payload: {
        ...buildPreviewPayload({
          adminLocale: locale,
          colorScheme,
          language,
          capabilities,
          customCodePreview,
          media: categoryPreview ? [...media, ...categoryPreview.media] : media,
          owner,
          sections,
          selectedSectionId: selectedId || undefined,
          viewportHeight: selectedViewport.height
        }),
        featureCategories: categoryPreview?.categories
      },
      type: previewMessageTypes.page
    });
  }, [
    capabilities,
    categoryPreview,
    colorScheme,
    customCodePreview,
    language,
    locale,
    media,
    owner,
    post,
    sections,
    selectedId,
    selectedViewport.height
  ]);

  const postViewport = useCallback(() => {
    const stage = stageRef.current;
    if (!ready || !stage) return;
    const currentWindowScrollY = window.scrollY;
    const stageTop = stage.getBoundingClientRect().top;
    const payload = resolveVisualPreviewViewport({
      currentWindowScrollY,
      previousDirection: directionRef.current,
      previousWindowScrollY: windowScrollRef.current,
      stageTop,
      viewportHeight: selectedViewport.height,
      zoom
    });
    directionRef.current = payload.direction;
    windowScrollRef.current = currentWindowScrollY;
    post({
      payload: {
        ...payload,
        dragBounds: {
          frameTop: stageTop,
          visibleTop: focusClearance ?? 0,
          visibleBottom: window.innerHeight,
          zoom
        }
      },
      type: previewMessageTypes.viewport
    });
  }, [focusClearance, post, ready, selectedViewport.height, zoom]);

  useEffect(() => {
    if (!ready || !capabilities?.reorder) return;
    post({
      type: "taskedin:preview-list-sort",
      activeId: listMove?.activeId ?? "",
      overId: listMove?.overId ?? ""
    });
  }, [capabilities?.reorder, listMove, post, ready]);

  useEffect(() => {
    if (ready) postPreview();
  }, [postPreview, ready]);

  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        postViewport();
      });
    };
    windowScrollRef.current = window.scrollY;
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, [postViewport, previewHeight, ready]);

  function changeViewport(next: PreviewDevice) {
    rememberViewport();
    selectViewport(next);
  }

  function changeZoom(step: -1 | 1) {
    rememberViewport();
    adjustZoom(step);
  }

  return (
    <div className="visual-canvas-column" data-admin-direction={direction}>
      <div className="page-visual-editor__toolbar-slot" style={placeholderStyle} />
      <div
        className="page-visual-editor__toolbar"
        data-position-mode={mode}
        ref={toolbarRef}
        style={toolbarStyle}
      >
        <div className="page-visual-editor__identity">
          <h2 id="visual-editor-title">{title}</h2>
          <p>{subtitle}</p>
        </div>
        <PreviewViewportSwitcher
          viewport={selectedViewport.key}
          changeViewport={changeViewport}
          responsive
        />
        <PreviewToolbarControls
          appearanceMessages={appearanceMessages}
          appearanceSelection={appearanceSelection}
          languageLabel={
            language === "en"
              ? t("pageBuilder.preview.inArabic")
              : t("pageBuilder.preview.inEnglish")
          }
          onAppearanceSelectionChange={setSelection}
          onLanguageToggle={() => {
            const next = language === "en" ? "ar" : "en";
            setLanguage(next);
            onLanguageChange?.(next);
          }}
        >
          {historyControls}
          <div
            aria-label={t("pageBuilder.preview.zoom")}
            className="visual-zoom-controls"
            role="group"
          >
            <EditorIconButton
              disabled={zoom <= minimumZoom}
              icon={<ZoomOut aria-hidden size={17} />}
              label={t("pageBuilder.preview.zoomOut")}
              onClick={() => changeZoom(-1)}
            />
            <output aria-live="polite">{Math.round(zoom * 100)}%</output>
            <EditorIconButton
              disabled={zoom >= maximumZoom}
              icon={<ZoomIn aria-hidden size={17} />}
              label={t("pageBuilder.preview.zoomIn")}
              onClick={() => changeZoom(1)}
            />
          </div>
          {onOpenSidebar && (
            <EditorIconButton
              className="visual-mobile-sections"
              icon={<Layers aria-hidden size={18} />}
              label={t("pageBuilder.actions.openSections")}
              onClick={onOpenSidebar}
            />
          )}
        </PreviewToolbarControls>
        {selectedViewport.key === "responsive" && (
          <PreviewDimensions viewport={selectedViewport} onChange={changeViewport} />
        )}
      </div>
      <main className="visual-canvas-workspace">
        <div
          className="visual-canvas-ruler"
          style={{ width: `${selectedViewport.width * zoom}px` }}
        >
          <span>{t(selectedViewport.labelKey)}</span>
          <span>
            {selectedViewport.width}×{selectedViewport.height}px · {Math.round(zoom * 100)}%
          </span>
        </div>
        <div className="visual-canvas-scroller" ref={scrollerRef}>
          <div
            className="visual-preview-stage"
            data-preview-language={language}
            ref={stageRef}
            style={
              {
                height: `${(ready ? previewHeight : selectedViewport.height) * zoom}px`,
                width: `${selectedViewport.width * zoom}px`
              } as CSSProperties
            }
          >
            {frame.error ? (
              <PreviewFrameFailure
                message={t("pageBuilder.preview.error")}
                onRetry={() => dispatchFrame({ type: "retry" })}
                retryLabel={t("pageBuilder.actions.retryPreview")}
              />
            ) : !ready ? (
              <div className="visual-preview-loading" role="status">
                {t("pageBuilder.preview.loading")}
              </div>
            ) : null}
            {!frame.error && (
              <iframe
                className="visual-preview-frame"
                key={iframeUrl}
                onLoad={() =>
                  restartPreviewFrameHandshake(
                    iframeRef.current?.contentWindow ?? null,
                    iframeOrigin,
                    () => dispatchFrame({ type: "loading" })
                  )
                }
                ref={iframeRef}
                src={iframeUrl}
                style={{
                  height: `${previewHeight}px`,
                  transform: `scale(${zoom})`,
                  width: `${selectedViewport.width}px`
                }}
                title={t("pageBuilder.preview.frameTitle", {
                  viewport: t(selectedViewport.labelKey)
                })}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
