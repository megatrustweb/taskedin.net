"use client";

import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { installPreviewDrag } from "./preview-drag";
import { PublicPageRenderer } from "../../components/public-page-renderer";
import { PublicFamilyStyles } from "../../components/public-family-styles";
import type { CustomCodeDiagnostic } from "../../components/custom-code/custom-code-messages";
import { PublicShell } from "../../components/public-shell";
import { PromotionalPopup } from "../../components/popup/promotional-popup.client";
import { languageDirection } from "../../lib/i18n";
import {
  cancelPublicThemeTransition,
  clearPublicThemeReveal,
  preparePublicThemeReveal,
  shouldAnimatePublicColorScheme
} from "../../lib/public-color-scheme";
import { brandTypeOverrides, publicThemeStyle } from "../../lib/public-theme";
import type { PublicBootstrap, PublicCollections, SupportedLanguage } from "../../lib/types";
import {
  customCodeDiagnosticsMessage,
  customCodePreviewRuntimeFromWidget
} from "./admin-custom-code-preview";
import {
  captureSubmit,
  isPreviewState,
  type PreviewColorScheme,
  type PreviewState
} from "./admin-preview-state";

export { isPreviewState, type PreviewState } from "./admin-preview-state";

const previewMessageType = "taskedin:page-preview";
const previewParentReadyType = "taskedin:preview-parent-ready";
const previewReadyType = "taskedin:preview-ready";
const previewHeightType = "taskedin:preview-height";
const previewSelectType = "taskedin:preview-select";
const previewErrorType = "taskedin:preview-error";
const previewViewportType = "taskedin:preview-viewport";
const previewViewportEvent = "taskedin:preview-viewport";
const previewWheelReleaseType = "taskedin:preview-wheel-release";
const previewWheelReleaseEvent = "taskedin:preview-wheel-release";

const previewFrameLabels = {
  ar: {
    connecting: "جارٍ الاتصال بمحرر الصفحة...",
    unavailable: "بيانات المعاينة العامة غير متاحة مؤقتًا."
  },
  en: {
    connecting: "Connecting to the page editor...",
    unavailable: "The public preview data is temporarily unavailable."
  }
} as const;

import { MaintenancePreview } from "./maintenance-preview";
import { SiteShellPreview } from "./shell-preview";
export type AdminPreviewMode = "composition" | "popup" | "thumbnail" | "shell" | "maintenance";

interface PreviewViewportState {
  dragBounds?: unknown;
  direction: "down" | "up";
  scrollY: number;
  viewportHeight: number;
}

export function resolvePreviewParentOrigin(referrer: string, currentOrigin: string) {
  try {
    if (!referrer) return null;
    const origin = new URL(referrer).origin;
    return origin === currentOrigin ? null : origin;
  } catch {
    return null;
  }
}

export function applyPreviewColorScheme(
  root: { dataset: { publicColorScheme?: string } },
  colorScheme: PreviewColorScheme
) {
  root.dataset.publicColorScheme = colorScheme;
}

export function applyPreviewColorSchemeIfCurrent(
  root: { dataset: { publicColorScheme?: string } },
  requestedColorScheme: PreviewColorScheme | null,
  colorScheme: PreviewColorScheme
) {
  if (requestedColorScheme !== colorScheme) return false;
  applyPreviewColorScheme(root, colorScheme);
  return true;
}

export function getAdminPreviewThemeRevealOrigin(
  adminLocale: SupportedLanguage,
  viewportWidth: number
) {
  return {
    x: adminLocale === "ar" ? 16 : Math.max(16, viewportWidth - 16),
    y: 16
  };
}

function messageOrigin() {
  return resolvePreviewParentOrigin(document.referrer, window.location.origin);
}

function isPreviewViewportState(value: unknown): value is PreviewViewportState {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    (record.direction === "down" || record.direction === "up") &&
    typeof record.scrollY === "number" &&
    Number.isFinite(record.scrollY) &&
    record.scrollY >= 0 &&
    typeof record.viewportHeight === "number" &&
    Number.isFinite(record.viewportHeight) &&
    record.viewportHeight >= 1 &&
    record.viewportHeight <= 3840
  );
}

export function AdminLivePreview({
  bootstrap,
  collections,
  documentNonce,
  initialAdminLocale
}: Readonly<{
  bootstrap: PublicBootstrap;
  collections: PublicCollections;
  documentNonce?: string;
  initialAdminLocale: SupportedLanguage;
}>) {
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const parentOriginRef = useRef<string | null>(null);
  const previewViewportRef = useRef<PreviewViewportState | null>(null);
  const activeThemeTransitionRef = useRef<Readonly<{
    id: string;
    transition: ViewTransition;
  }> | null>(null);
  const previewColorSchemeRef = useRef<PreviewColorScheme | null>(null);
  const requestedColorSchemeRef = useRef<PreviewColorScheme | null>(null);
  const themeTransitionSequenceRef = useRef(0);

  function notifyParent(message: Record<string, unknown>) {
    window.parent.postMessage(message, parentOriginRef.current ?? "*");
  }

  useEffect(() => {
    parentOriginRef.current = messageOrigin();
    const receivePreview = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent) return;
      if (!event.data || typeof event.data !== "object") return;
      const message = event.data as Record<string, unknown>;
      if (message.type === previewParentReadyType) {
        parentOriginRef.current = event.origin;
        notifyParent({ type: previewReadyType, documentTime: window.performance.timeOrigin });
        return;
      }
      if (parentOriginRef.current && event.origin !== parentOriginRef.current) return;
      if (
        message.type === "taskedin:thumbnail-motion" &&
        typeof message.playing === "boolean" &&
        parentOriginRef.current === event.origin
      ) {
        const root = document.documentElement;
        if (root.dataset.thumbnailMotion) {
          root.dataset.thumbnailMotion = message.playing ? "playing" : "paused";
          window.dispatchEvent(new Event("taskedin:thumbnail-motion"));
        }
        return;
      }
      if (message.type === "taskedin:preview-solution-tab") {
        const { index, widgetId } = message;
        if (
          typeof widgetId !== "string" ||
          typeof index !== "number" ||
          !Number.isInteger(index) ||
          index < 0 ||
          index >= 8
        )
          return;
        const sections = rootRef.current?.querySelectorAll<HTMLElement>("[data-page-widget-id]");
        const section = Array.from(sections ?? []).find(
          (node) => node.dataset.pageWidgetId === widgetId
        );
        const tabs = section?.querySelectorAll<HTMLButtonElement>(
          'button.home-tabs__tab[role="tab"]'
        );
        tabs?.[index]?.click();
        return;
      }
      if (
        message.type === "taskedin:preview-list-sort" &&
        typeof message.activeId === "string" &&
        typeof message.overId === "string"
      ) {
        rootRef.current?.dispatchEvent(
          new CustomEvent("preview-list-sort", {
            detail: { activeId: message.activeId, overId: message.overId }
          })
        );
        return;
      }
      if (message.type === previewViewportType && isPreviewViewportState(message.payload)) {
        previewViewportRef.current = message.payload;
        window.dispatchEvent(
          new CustomEvent<PreviewViewportState>(previewViewportEvent, {
            detail: message.payload
          })
        );
        return;
      }
      if (message.type === previewMessageType && isPreviewState(message.payload)) {
        const root = document.documentElement;
        if (message.payload.mode === "thumbnail") {
          parentOriginRef.current ??= event.origin;
          root.dataset.thumbnailMotion ??= "paused";
        } else delete root.dataset.thumbnailMotion;
        setPreview(message.payload);
      }
    };
    const releasePreviewWheel = (event: Event) => {
      const deltaY = (event as CustomEvent<{ deltaY?: unknown }>).detail?.deltaY;
      if (typeof deltaY !== "number" || !Number.isFinite(deltaY)) return;
      notifyParent({ deltaY, type: previewWheelReleaseType });
    };
    window.addEventListener("message", receivePreview);
    window.addEventListener(previewWheelReleaseEvent, releasePreviewWheel);
    notifyParent({ type: previewReadyType, documentTime: window.performance.timeOrigin });
    return () => {
      window.removeEventListener("message", receivePreview);
      window.removeEventListener(previewWheelReleaseEvent, releasePreviewWheel);
    };
  }, []);

  useEffect(() => {
    const viewport = previewViewportRef.current;
    if (!preview || !viewport) return;
    const frame = window.requestAnimationFrame(() => {
      window.dispatchEvent(
        new CustomEvent<PreviewViewportState>(previewViewportEvent, { detail: viewport })
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [preview]);

  useEffect(() => {
    if (!preview) return;
    const nextColorScheme = preview.colorScheme;
    requestedColorSchemeRef.current = nextColorScheme;
    const currentColorScheme = previewColorSchemeRef.current;
    const root = document.documentElement;
    const commit = () => {
      if (
        !applyPreviewColorSchemeIfCurrent(root, requestedColorSchemeRef.current, nextColorScheme)
      ) {
        return;
      }
      previewColorSchemeRef.current = nextColorScheme;
    };

    const activeTransition = activeThemeTransitionRef.current;
    if (activeTransition) {
      activeThemeTransitionRef.current = null;
      cancelPublicThemeTransition(
        {
          id: activeTransition.id,
          skipTransition: () => activeTransition.transition.skipTransition()
        },
        (id) => clearPublicThemeReveal(root, id)
      );
    }
    if (currentColorScheme === nextColorScheme) return;
    if (currentColorScheme === null) {
      commit();
      return;
    }

    const origin = getAdminPreviewThemeRevealOrigin(preview.adminLocale, window.innerWidth);
    const shouldAnimate = shouldAnimatePublicColorScheme({
      currentPreference: currentColorScheme,
      nextPreference: nextColorScheme,
      origin,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      supportsViewTransitions: typeof document.startViewTransition === "function",
      systemPrefersDark: window.matchMedia("(prefers-color-scheme: dark)").matches
    });
    if (!shouldAnimate) {
      commit();
      return;
    }

    const transitionId = `admin-preview-theme-${++themeTransitionSequenceRef.current}`;
    preparePublicThemeReveal(root, {
      id: transitionId,
      origin,
      viewport: { height: window.innerHeight, width: window.innerWidth }
    });

    let transition: ViewTransition;
    try {
      transition = document.startViewTransition(commit);
    } catch {
      clearPublicThemeReveal(root, transitionId);
      commit();
      return;
    }
    activeThemeTransitionRef.current = { id: transitionId, transition };
    void transition.finished
      .finally(() => {
        clearPublicThemeReveal(root, transitionId);
        if (activeThemeTransitionRef.current?.id === transitionId) {
          activeThemeTransitionRef.current = null;
        }
      })
      .catch(() => undefined);
  }, [preview?.adminLocale, preview?.colorScheme]);

  useEffect(
    () => () => {
      requestedColorSchemeRef.current = null;
      const activeTransition = activeThemeTransitionRef.current;
      if (!activeTransition) return;
      activeThemeTransitionRef.current = null;
      cancelPublicThemeTransition(
        {
          id: activeTransition.id,
          skipTransition: () => activeTransition.transition.skipTransition()
        },
        (id) => clearPublicThemeReveal(document.documentElement, id)
      );
    },
    []
  );

  const reorderable = preview?.mode === "composition" && preview.capabilities?.reorder === true;
  const orderKey = reorderable ? JSON.stringify(preview.page.widgets?.map(({ id }) => id)) : "";
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !reorderable) return;
    return installPreviewDrag(root, () => previewViewportRef.current?.dragBounds, notifyParent);
  }, [orderKey, reorderable, preview?.language]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !preview || preview.mode === "thumbnail") return;
    let layoutTimer = 0;
    const sendLayout = () => {
      window.clearTimeout(layoutTimer);
      layoutTimer = window.setTimeout(() => {
        const rootRect = root.getBoundingClientRect();
        const widgets = [...root.querySelectorAll<HTMLElement>("[data-page-widget-id]")].map(
          (boundary) => {
            const content = boundary.firstElementChild;
            const contentRect =
              content?.getBoundingClientRect() ?? boundary.getBoundingClientRect();
            return {
              height: Math.ceil(contentRect.height),
              id: boundary.dataset.pageWidgetId,
              top: Math.max(0, Math.ceil(contentRect.top - rootRect.top))
            };
          }
        );
        notifyParent({
          height: Math.ceil(Math.max(root.scrollHeight, rootRect.height)),
          type: previewHeightType,
          viewportWidth: window.innerWidth,
          widgets
        });
      });
    };
    const observer = new ResizeObserver(sendLayout);
    observer.observe(root);
    sendLayout();
    return () => {
      window.clearTimeout(layoutTimer);
      observer.disconnect();
    };
  }, [preview]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !preview || preview.mode === "thumbnail") return;
    const loadPreviewImages = (scope: ParentNode) => {
      if (scope instanceof HTMLImageElement && scope.loading === "lazy") {
        scope.loading = "eager";
      }
      scope.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((image) => {
        image.loading = "eager";
      });
    };
    loadPreviewImages(root);
    const observer = new MutationObserver((records) => {
      records.forEach((record) =>
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) loadPreviewImages(node);
        })
      );
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [preview]);

  function selectFromTarget(target: EventTarget | null) {
    if (!(target instanceof Element)) return;
    const boundary = target.closest<HTMLElement>("[data-page-widget-id]");
    if (!boundary?.dataset.pageWidgetId) return;
    notifyParent({ type: previewSelectType, widgetId: boundary.dataset.pageWidgetId });
  }

  function captureClick(event: MouseEvent<HTMLDivElement>) {
    if (preview?.mode === "shell" || preview?.mode === "maintenance") {
      if (event.target instanceof Element && event.target.closest("a[href]")) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (preview?.mode === "popup") {
      if (event.target instanceof Element && event.target.closest("a[href]")) {
        event.preventDefault();
      }
      return;
    }
    if (event.nativeEvent.isTrusted && event.target instanceof Element) {
      if (event.target.closest("[data-preview-drag]")) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const action = event.target.closest<HTMLElement>("[data-preview-action]");
      const boundary = event.target.closest<HTMLElement>("[data-page-widget-id]");
      if (action?.dataset.previewAction && boundary?.dataset.pageWidgetId) {
        notifyParent({
          action: action.dataset.previewAction,
          type: "taskedin:preview-action",
          widgetId: boundary.dataset.pageWidgetId
        });
      } else {
        selectFromTarget(event.target);
      }
    }
    // Allow only local carousel controls through the editor's navigation guard.
    if (
      preview?.mode === "composition" &&
      event.target instanceof Element &&
      event.target.closest(
        '.home-tabs button.home-tabs__tab[role="tab"], .home-tabs .home-solution-slider__controls button, .about-capabilities__controls button, .about-capability-card > summary, .about-origin-timeline__marker'
      )
    )
      return;
    event.preventDefault();
    event.stopPropagation();
  }

  function relayCustomCodeDiagnostic(
    sectionId: string,
    instanceToken: string,
    diagnostic: CustomCodeDiagnostic
  ) {
    const widget =
      preview?.mode === "composition"
        ? preview.page.widgets?.find((candidate) => candidate.id === sectionId)
        : undefined;
    const runtime = customCodePreviewRuntimeFromWidget(widget);
    if (!runtime || runtime.instanceToken !== instanceToken) return;
    notifyParent(customCodeDiagnosticsMessage(sectionId, instanceToken, diagnostic));
  }

  const language = preview?.language ?? bootstrap.defaultLanguage;
  // Switching preview languages does not navigate the iframe. Public styles
  // also match [dir] and :lang() on ancestors above the shell.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const { dir, lang } = root;
    root.dir = languageDirection(language);
    root.lang = language;
    return () => {
      root.dir = dir;
      root.lang = lang;
    };
  }, [language]);
  const adminLocale = preview?.adminLocale ?? initialAdminLocale;
  const previewStyle = {
    ...publicThemeStyle(bootstrap.theme, language),
    "--admin-preview-viewport-height": `${preview?.viewportHeight ?? 900}px`
  } as CSSProperties;

  return (
    <div
      className={
        preview?.mode === "composition" || preview?.mode === "thumbnail"
          ? "admin-live-preview site-shell"
          : "admin-live-preview"
      }
      data-brand-type={brandTypeOverrides(bootstrap.theme, language)}
      data-admin-locale={adminLocale}
      data-admin-preview="true"
      data-admin-preview-mode={preview?.mode}
      data-admin-preview-static-motion="true"
      dir={languageDirection(language)}
      lang={language}
      onClickCapture={captureClick}
      onSubmitCapture={(event) => captureSubmit(event, preview?.mode)}
      ref={rootRef}
      style={previewStyle}
    >
      {reorderable ? (
        <span
          aria-live="polite"
          data-preview-position=""
          lang={adminLocale}
          className="preview-drag-position"
        />
      ) : null}
      {preview ? (
        <AdminPreviewContent
          bootstrap={bootstrap}
          collections={collections}
          documentNonce={documentNonce}
          onCustomCodeDiagnostic={relayCustomCodeDiagnostic}
          preview={preview}
        />
      ) : (
        <div
          className="admin-live-preview__loading"
          dir={languageDirection(adminLocale)}
          lang={adminLocale}
          role="status"
        >
          {previewFrameLabels[adminLocale].connecting}
        </div>
      )}
    </div>
  );
}

export function AdminPreviewContent({
  bootstrap,
  collections,
  documentNonce,
  onCustomCodeDiagnostic,
  preview
}: Readonly<{
  bootstrap: PublicBootstrap;
  collections: PublicCollections;
  documentNonce?: string;
  onCustomCodeDiagnostic?: (
    sectionId: string,
    instanceToken: string,
    diagnostic: CustomCodeDiagnostic
  ) => void;
  preview: PreviewState;
}>) {
  if (preview.mode === "maintenance")
    return (
      <MaintenancePreview
        bootstrap={bootstrap}
        language={preview.language}
        block={preview.maintenance}
      />
    );
  if (preview.mode === "shell")
    return (
      <SiteShellPreview
        bootstrap={bootstrap}
        draft={preview.shell}
        language={preview.language}
        media={preview.media}
      />
    );
  if (preview.mode === "popup") {
    return (
      <PromotionalPopup
        campaign={preview.popup}
        language={preview.language}
        preview
        themeStyle={publicThemeStyle(bootstrap.theme, preview.language) as CSSProperties}
      />
    );
  }
  if (preview.mode === "thumbnail") {
    return (
      <>
        <PublicFamilyStyles
          includeInactive
          language={preview.language}
          purpose={preview.page.purpose}
          widgets={preview.page.widgets ?? []}
        />
        <PublicPageRenderer
          bootstrap={bootstrap}
          collections={collections}
          language={preview.language}
          page={preview.page}
          preview={{ kind: "thumbnail", media: preview.media }}
        />
      </>
    );
  }

  return (
    <PublicShell bootstrap={bootstrap} language={preview.language} page={preview.page} preview>
      <PublicPageRenderer
        bootstrap={bootstrap}
        collections={
          preview.featureCategories?.length
            ? {
                ...collections,
                featureCategories: Array.from(
                  new Map(
                    [...collections.featureCategories, ...preview.featureCategories].map(
                      (category) => [category.id, category]
                    )
                  ).values()
                )
              }
            : collections
        }
        language={preview.language}
        page={preview.page}
        preview={{
          adminLocale: preview.adminLocale,
          capabilities: preview.capabilities,
          documentNonce,
          kind: "composition",
          media: preview.media,
          selectedWidgetId: preview.selectedWidgetId,
          onCustomCodeDiagnostic
        }}
      />
    </PublicShell>
  );
}

export function AdminPreviewUnavailable({
  adminLocale
}: Readonly<{ adminLocale: SupportedLanguage }>) {
  useEffect(() => {
    window.parent.postMessage({ type: previewErrorType }, "*");
  }, []);

  return (
    <main
      className="admin-live-preview__loading"
      dir={languageDirection(adminLocale)}
      lang={adminLocale}
      role="alert"
    >
      {previewFrameLabels[adminLocale].unavailable}
    </main>
  );
}
