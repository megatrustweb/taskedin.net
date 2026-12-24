"use client";

import { Laptop, Monitor, RefreshCcw, Smartphone, Tablet, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react";

import type { PopupResourceAccess } from "./popup-editor-load";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { ExternalLink, MediaFile } from "../../lib/types";
import { usePreviewUrl } from "../page-builder/composition-editor/preview-origin";
import { EditorIconButton } from "../page-builder/composition-editor/section-list";
import {
  PreviewToolbarControls,
  usePreviewAppearance,
  type PreviewAppearanceMessages
} from "../page-builder/composition-editor/preview-appearance-control";
import {
  previewMessageTypes,
  restartPreviewFrameHandshake,
  usePreviewBridge,
  type PopupPreviewPayload
} from "../page-builder/composition-editor/use-preview-bridge";
import type { PopupFormState } from "./popup-editor-state";
import {
  PreviewFrameFailure,
  usePreviewFrameRecovery
} from "../page-builder/composition-editor/preview-frame-recovery";
import { localizedPopupName, popupPreviewErrorKey } from "./popup-localization";
import { popupFormToPreview } from "./popup-preview-state";
import type { PopupCampaignDetail } from "./types";

export {
  PreviewFrameFailure as PopupPreviewFailure,
  reducePreviewFrame as reducePopupPreviewFrame
} from "../page-builder/composition-editor/preview-frame-recovery";

const viewportModes = [
  {
    height: 844,
    key: "mobile",
    labelKey: "popups.preview.viewport.mobile",
    width: 390,
    zoom: 0.9,
    icon: Smartphone
  },
  {
    height: 1024,
    key: "tablet",
    labelKey: "popups.preview.viewport.tablet",
    width: 768,
    zoom: 0.7,
    icon: Tablet
  },
  {
    height: 768,
    key: "laptop",
    labelKey: "popups.preview.viewport.laptop",
    width: 1024,
    zoom: 0.6,
    icon: Laptop
  },
  {
    height: 900,
    key: "desktop",
    labelKey: "popups.preview.viewport.desktop",
    width: 1440,
    zoom: 0.5,
    icon: Monitor
  },
  {
    height: 960,
    key: "wide",
    labelKey: "popups.preview.viewport.wide",
    width: 1728,
    zoom: 0.4,
    icon: Monitor
  }
] as const;

const minimumZoom = 0.15;
const maximumZoom = 1;
const zoomStep = 0.1;

export interface PopupPreviewResources {
  access?: PopupResourceAccess;
  defaultLanguage: "ar" | "en";
  externalLinks: ExternalLink[];
  media: MediaFile[];
  pages: Array<{
    id: string;
    parentId?: string | null;
    purpose: string;
    slugAr: string;
    slugEn: string;
    status: string;
  }>;
  previewBaseUrl?: string | null;
}

interface PopupPreviewIdentity {
  id: string;
  nameAr?: string | null;
  nameEn: string;
  publicRevision: number;
}

export function PopupPreviewCanvas({
  campaign,
  form,
  historyControls,
  language,
  onLanguageChange,
  resources
}: Readonly<{
  campaign: PopupPreviewIdentity | null;
  form: PopupFormState;
  historyControls?: ReactNode;
  language: "ar" | "en";
  onLanguageChange: (language: "ar" | "en") => void;
  resources: PopupPreviewResources;
}>) {
  const i18n = useOptionalAdminI18n();
  const { direction, locale, number, t } = i18n;
  const { colorScheme, selection: appearanceSelection, setSelection } = usePreviewAppearance();
  const [viewport, setViewport] = useState<(typeof viewportModes)[number]["key"]>("desktop");
  const [zoom, setZoom] = useState(0.5);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const selected = viewportModes.find((mode) => mode.key === viewport) ?? viewportModes[3];
  const iframeUrl = usePreviewUrl(resources.previewBaseUrl ?? "");
  const iframeOrigin = useMemo(() => new URL(iframeUrl).origin, [iframeUrl]);
  const appearanceMessages: PreviewAppearanceMessages = {
    menuLabel: t("popups.preview.appearance.menu"),
    optionLabels: {
      admin: t("popups.preview.appearance.followAdmin"),
      light: t("popups.preview.appearance.light"),
      dark: t("popups.preview.appearance.dark")
    },
    triggerLabel: (mode) => t("popups.preview.appearance.trigger", { mode })
  };
  const projection = useMemo(() => {
    const image = (language === "ar" ? form.mediaIdAr : form.mediaIdEn) || form.sharedMediaId;
    if (resources.access?.media === false && image)
      return { error: t("popups.access.media"), popup: null };
    if (
      resources.access?.links === false &&
      form.kind === "OFFER" &&
      form.destination.externalLinkKey
    )
      return { error: t("popups.access.links"), popup: null };
    try {
      return {
        error: null,
        popup: popupFormToPreview({
          campaignId: campaign?.id ?? "popup-draft",
          defaultLanguage: resources.defaultLanguage,
          externalLinks: resources.externalLinks,
          form,
          language,
          media: resources.media,
          pages: resources.pages,
          publicRevision: campaign?.publicRevision ?? 1
        })
      };
    } catch (error) {
      return {
        error: t(popupPreviewErrorKey(error)),
        popup: null
      };
    }
  }, [campaign, form, language, resources, t]);

  const [frame, dispatchFrame] = usePreviewFrameRecovery(iframeUrl, !projection.error);
  const post = usePreviewBridge({
    iframeRef,
    origin: iframeOrigin,
    onError: useCallback(() => {
      dispatchFrame({ type: "error" });
    }, []),
    onHeight: useCallback(() => undefined, []),
    onReady: useCallback(() => {
      dispatchFrame({ type: "ready" });
    }, []),
    onSelect: useCallback(() => undefined, [])
  });

  const postPreview = useCallback(() => {
    if (!projection.popup) return;
    const payload: PopupPreviewPayload = {
      adminLocale: locale,
      colorScheme,
      language,
      media: [],
      mode: "popup",
      popup: projection.popup,
      viewportHeight: selected.height
    };
    post({ payload, type: previewMessageTypes.page });
  }, [colorScheme, language, locale, post, projection.popup, selected.height]);

  useEffect(() => {
    if (frame.ready) postPreview();
  }, [frame.ready, postPreview]);

  const retryPreview = useCallback(() => {
    dispatchFrame({ type: "retry" });
  }, []);

  function changeViewport(next: (typeof viewportModes)[number]) {
    setViewport(next.key);
    setZoom(next.zoom);
  }

  return (
    <div className="visual-canvas-column" data-popup-content-language={language} dir={direction}>
      <div className="page-visual-editor__toolbar">
        <div className="page-visual-editor__identity">
          <h2>{t("popups.preview.liveTitle")}</h2>
          <p>
            {campaign
              ? localizedPopupName(locale, campaign, t("common.values.unavailable"))
              : t("popups.preview.unsavedPopup")}{" "}
            · {t("popups.preview.protectedRenderer")}
          </p>
        </div>
        {historyControls}
        <div
          aria-label={t("popups.preview.width")}
          className="visual-viewport-switcher"
          role="group"
        >
          {viewportModes.map((mode) => {
            const Icon = mode.icon;
            const label = t(mode.labelKey);
            return (
              <button
                aria-label={t("popups.preview.viewport.preview", { viewport: label })}
                aria-pressed={viewport === mode.key}
                className={viewport === mode.key ? "is-active" : ""}
                key={mode.key}
                onClick={() => changeViewport(mode)}
                type="button"
              >
                <Icon aria-hidden size={17} /> <span>{label}</span>
              </button>
            );
          })}
        </div>
        <PreviewToolbarControls
          appearanceMessages={appearanceMessages}
          appearanceSelection={appearanceSelection}
          languageLabel={t(
            language === "en" ? "popups.preview.language.arabic" : "popups.preview.language.english"
          )}
          onAppearanceSelectionChange={setSelection}
          onLanguageToggle={() => onLanguageChange(language === "en" ? "ar" : "en")}
        >
          <div aria-label={t("popups.preview.zoom")} className="visual-zoom-controls" role="group">
            <EditorIconButton
              disabled={zoom <= minimumZoom}
              icon={<ZoomOut aria-hidden size={17} />}
              label={t("popups.preview.zoomOut")}
              onClick={() => setZoom((current) => clampZoom(current - zoomStep))}
            />
            <output aria-live="polite">{number(Math.round(zoom * 100))}%</output>
            <EditorIconButton
              disabled={zoom >= maximumZoom}
              icon={<ZoomIn aria-hidden size={17} />}
              label={t("popups.preview.zoomIn")}
              onClick={() => setZoom((current) => clampZoom(current + zoomStep))}
            />
          </div>
          <EditorIconButton
            disabled={!projection.popup}
            icon={<RefreshCcw aria-hidden size={17} />}
            label={t("popups.preview.reopen")}
            onClick={frame.error ? retryPreview : postPreview}
          />
        </PreviewToolbarControls>
      </div>
      <section aria-label={t("popups.preview.canvas")} className="visual-canvas-workspace">
        <div className="visual-canvas-ruler" style={{ width: `${selected.width * zoom}px` }}>
          <span>{t(selected.labelKey)}</span>
          <span>
            {number(selected.width)}×{number(selected.height)}px · {number(Math.round(zoom * 100))}%
          </span>
        </div>
        <div className="visual-canvas-scroller">
          <div
            className="visual-preview-stage"
            style={
              {
                height: `${selected.height * zoom}px`,
                width: `${selected.width * zoom}px`
              } as CSSProperties
            }
          >
            {projection.error ? (
              <div className="visual-preview-loading" role="alert">
                {projection.error}
              </div>
            ) : frame.error ? (
              <PreviewFrameFailure
                message={t("popups.preview.errors.frame")}
                onRetry={retryPreview}
                retryLabel={t("popups.preview.retry")}
              />
            ) : (
              <>
                {!frame.ready ? (
                  <div className="visual-preview-loading" role="status">
                    {t("popups.preview.connecting")}
                  </div>
                ) : null}
                <iframe
                  className="visual-preview-frame"
                  key={frame.instance}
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
                    height: `${selected.height}px`,
                    transform: `scale(${zoom})`,
                    width: `${selected.width}px`
                  }}
                  title={t("popups.preview.iframeTitle", {
                    viewport: t(selected.labelKey)
                  })}
                />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function PopupPreviewFrame({
  campaign,
  form,
  initialLanguage,
  ...resources
}: Readonly<
  {
    campaign: PopupCampaignDetail;
    form: PopupFormState;
    initialLanguage?: "ar" | "en";
  } & PopupPreviewResources
>) {
  const { direction, t } = useOptionalAdminI18n();
  const [language, setLanguage] = useState(initialLanguage ?? resources.defaultLanguage);
  return (
    <div className="standalone-page-preview" dir={direction}>
      <div className="standalone-page-preview__back">
        <Link href={`/popups/${campaign.id}`}>{t("popups.preview.back")}</Link>
        <span>{t("popups.preview.notice")}</span>
      </div>
      <PopupPreviewCanvas
        campaign={campaign}
        form={form}
        language={language}
        onLanguageChange={setLanguage}
        resources={resources}
      />
    </div>
  );
}

function clampZoom(value: number): number {
  return Math.min(maximumZoom, Math.max(minimumZoom, Math.round(value * 100) / 100));
}
