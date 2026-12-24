"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type {
  MaintenanceBlockConfig,
  PublicMedia,
  PublicHeaderConfig
} from "@taskedin/shared-types-validation";
import type { NavigationItem, FooterSection } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import {
  usePreviewUrl,
  useTrustedPreviewOrigin
} from "../page-builder/composition-editor/preview-origin";
import {
  PreviewFrameFailure,
  usePreviewFrameRecovery
} from "../page-builder/composition-editor/preview-frame-recovery";
import {
  PreviewViewportSwitcher,
  usePreviewViewport,
  minimumZoom,
  maximumZoom
} from "../page-builder/composition-editor/preview-viewport-switcher";
import {
  PreviewToolbarControls,
  usePreviewAppearance
} from "../page-builder/composition-editor/preview-appearance-control";
import { EditorIconButton } from "../page-builder/composition-editor/section-list";
import {
  previewMessageTypes,
  restartPreviewFrameHandshake,
  usePreviewBridge
} from "../page-builder/composition-editor/use-preview-bridge";
import styles from "./site-visual.module.css";

export interface SitePreviewProps {
  kind: "header" | "footer" | "maintenance";
  language: "ar" | "en";
  onLanguageChange: (language: "ar" | "en") => void;
  draft: {
    footer?: FooterSection[];
    navigation?: NavigationItem[];
    header?: PublicHeaderConfig;
    media?: PublicMedia[];
    maintenance?: MaintenanceBlockConfig;
  };
}

export function projectShellDraft({ kind, draft }: Pick<SitePreviewProps, "kind" | "draft">) {
  const visibility = ({
    id,
    ordering,
    visibleInAr,
    visibleInEn
  }: NavigationItem | FooterSection) => ({ id, ordering, visibleInAr, visibleInEn });
  if (kind === "footer")
    return {
      kind,
      footer: draft.footer?.map((row) => ({
        ...visibility(row),
        titleEn: row.titleEn,
        titleAr: row.titleAr,
        contentEn: row.contentEn,
        contentAr: row.contentAr
      }))
    };
  return {
    kind,
    header: draft.header,
    navigation: draft.navigation?.map((row) => ({
      ...visibility(row),
      labelEn: row.labelEn,
      labelAr: row.labelAr,
      pageId: row.pageId,
      url: row.url,
      externalLinkId: row.externalLinkId,
      parentId: row.parentId,
      metadata: row.metadata ?? {}
    }))
  };
}
export function SitePreview({
  kind,
  draft,
  historyControls,
  language,
  onLanguageChange
}: Readonly<SitePreviewProps & { historyControls?: ReactNode }>) {
  const { t, locale, direction } = useAdminI18n();
  const { colorScheme, selection, setSelection } = usePreviewAppearance();
  const {
    selectedViewport: device,
    scrollerRef,
    zoom,
    selectViewport,
    adjustZoom
  } = usePreviewViewport();
  const ref = useRef<HTMLIFrameElement>(null);
  const trusted = useTrustedPreviewOrigin();
  const url = usePreviewUrl(trusted ?? "", locale);
  const origin = new URL(url).origin;
  const [frame, dispatch] = usePreviewFrameRecovery(url);
  const post = usePreviewBridge({
    iframeRef: ref,
    origin,
    onError: () => dispatch({ type: "error" }),
    onReady: () => dispatch({ type: "ready" }),
    onHeight: () => undefined,
    onSelect: () => undefined
  });
  useEffect(() => {
    if (!frame.ready || trusted !== origin) return;
    const handle = window.requestAnimationFrame(() =>
      post({
        type: previewMessageTypes.page,
        payload: {
          ...(kind === "maintenance"
            ? { mode: "maintenance", maintenance: draft.maintenance }
            : { mode: "shell", shell: projectShellDraft({ kind, draft }) }),
          adminLocale: locale,
          language,
          colorScheme,
          media: draft.media ?? [],
          viewportHeight: device.height
        }
      })
    );
    return () => window.cancelAnimationFrame(handle);
  }, [
    trusted,
    origin,
    frame.ready,
    post,
    kind,
    draft,
    locale,
    language,
    colorScheme,
    device.height
  ]);
  return (
    <div className={`visual-canvas-column ${styles.canvas}`} data-admin-direction={direction}>
      <div className="page-visual-editor__toolbar">
        <div className="page-visual-editor__identity">
          <h2>
            {t(kind === "maintenance" ? "general.maintenance.editor" : "structure.shell.preview")}
          </h2>
        </div>
        {historyControls}
        <PreviewViewportSwitcher viewport={device.key} changeViewport={selectViewport} />
        <PreviewToolbarControls
          appearanceMessages={{
            menuLabel: t("pageBuilder.preview.appearance.menu"),
            optionLabels: {
              admin: t("pageBuilder.preview.appearance.followAdmin"),
              light: t("pageBuilder.preview.appearance.light"),
              dark: t("pageBuilder.preview.appearance.dark")
            },
            triggerLabel: (mode) => t("pageBuilder.preview.appearance.trigger", { mode })
          }}
          appearanceSelection={selection}
          languageLabel={t(
            language === "en" ? "pageBuilder.preview.inArabic" : "pageBuilder.preview.inEnglish"
          )}
          onAppearanceSelectionChange={setSelection}
          onLanguageToggle={() => onLanguageChange(language === "en" ? "ar" : "en")}
        >
          <div className="visual-zoom-controls">
            <EditorIconButton
              icon={<ZoomOut size={16} />}
              label={t("pageBuilder.preview.zoomOut")}
              disabled={zoom <= minimumZoom}
              onClick={() => adjustZoom(-1)}
            />
            <output>{Math.round(zoom * 100)}%</output>
            <EditorIconButton
              icon={<ZoomIn size={16} />}
              label={t("pageBuilder.preview.zoomIn")}
              disabled={zoom >= maximumZoom}
              onClick={() => adjustZoom(1)}
            />
          </div>
        </PreviewToolbarControls>
      </div>
      <div className="visual-canvas-workspace">
        <div className="visual-canvas-ruler">
          <span>{t(device.labelKey)}</span>
          <span dir="ltr">
            {device.width} × {device.height}px
          </span>
        </div>
        <div className="visual-canvas-scroller" ref={scrollerRef}>
          <div
            className="visual-preview-stage"
            style={{ width: device.width * zoom, height: device.height * zoom }}
          >
            {frame.error || trusted !== origin ? (
              <PreviewFrameFailure
                message={t("pageBuilder.preview.error")}
                onRetry={() => dispatch({ type: "retry" })}
                retryLabel={t("pageBuilder.actions.retryPreview")}
              />
            ) : (
              <>
                {!frame.ready && (
                  <div className="visual-preview-loading" role="status">
                    {t("pageBuilder.preview.loading")}
                  </div>
                )}
                <iframe
                  key={frame.instance}
                  className="visual-preview-frame"
                  src={url}
                  title={t("pageBuilder.preview.frameTitle", { viewport: t(device.labelKey) })}
                  ref={ref}
                  onLoad={() =>
                    restartPreviewFrameHandshake(ref.current?.contentWindow ?? null, origin, () =>
                      dispatch({ type: "loading" })
                    )
                  }
                  style={{
                    height: device.height,
                    width: device.width,
                    transform: `scale(${zoom})`
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
