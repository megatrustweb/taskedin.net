"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { usePreviewUrl } from "./preview-origin";
import { blockPreviewPurpose } from "./preview-context";
import { useAdminColorScheme } from "../../../components/shell/admin-color-scheme-provider";
import { localizedBlockName } from "../page-builder-localization";
import type { BlockDefinition, PreviewBlockSummary } from "../types";
import type { BlockOption, CompositionOwner, EditorLanguage, LoadBlockDefinition } from "./types";
import {
  buildPreviewPayload,
  notifyPreviewParentReady,
  previewMessageTypes,
  usePreviewBridge,
  type PreviewColorScheme,
  type PreviewPayload
} from "./use-preview-bridge";

const thumbnailViewportWidth = 1280;
const thumbnailViewportHeight = 720;

export function getCachedBlockDefinition(
  cache: Map<string, Promise<BlockDefinition>>,
  loadBlockDefinition: LoadBlockDefinition,
  id: string
): Promise<BlockDefinition> {
  const cached = cache.get(id);
  if (cached) return cached;
  const request = loadBlockDefinition(id).catch((error: unknown) => {
    cache.delete(id);
    throw error;
  });
  cache.set(id, request);
  return request;
}

export async function resolveBlockPreview(
  loadBlockDefinition: LoadBlockDefinition,
  id: string
): Promise<
  { status: "ready"; block: BlockDefinition } | { status: "error"; reason: "UNAVAILABLE" }
> {
  try {
    return { block: await loadBlockDefinition(id), status: "ready" };
  } catch {
    return { reason: "UNAVAILABLE", status: "error" };
  }
}

export function blockDefinitionToPreviewSummary(block: BlockDefinition): PreviewBlockSummary {
  return {
    id: block.id,
    key: block.key,
    nameAr: block.nameAr,
    nameEn: block.nameEn,
    descriptionAr: block.descriptionAr,
    descriptionEn: block.descriptionEn,
    category: block.category,
    styleKey: block.styleKey,
    status: block.status,
    version: block.version,
    updatedAt: block.updatedAt,
    rendererDefinitionId: block.rendererDefinitionId,
    renderer: { key: block.renderer.key },
    usage: block.usage,
    preview: {
      defaultContentAr: block.defaultContentAr,
      defaultContentEn: block.defaultContentEn,
      defaultConfig: block.defaultConfig,
      catalogRevision: block.catalogRevision,
      schemaVersion: block.schemaVersion,
      renderer: block.renderer,
      previewMedia: block.previewMedia
    }
  };
}

export function buildBlockThumbnailPayload(
  block: PreviewBlockSummary,
  language: EditorLanguage,
  colorScheme: PreviewColorScheme
): PreviewPayload {
  const owner: CompositionOwner = {
    id: `block-preview-${block.id}`,
    purpose: blockPreviewPurpose(block.key),
    titleAr: block.nameAr,
    titleEn: block.nameEn,
    status: "ACTIVE",
    version: block.version
  };
  return buildPreviewPayload({
    adminLocale: language,
    colorScheme,
    language,
    media: block.preview.previewMedia,
    mode: "thumbnail",
    owner,
    sections: [
      {
        id: `block-preview-section-${block.id}`,
        ownerId: owner.id,
        ownerKind: "block",
        pagePurpose: owner.purpose ?? undefined,
        blockDefinitionId: block.id,
        blockKey: block.key,
        blockNameAr: block.nameAr,
        blockNameEn: block.nameEn,
        category: block.category,
        rendererDefinitionId: block.preview.renderer.id,
        rendererKey: block.preview.renderer.key,
        rendererSchema: block.preview.renderer.schema,
        contentAr: block.preview.defaultContentAr,
        contentEn: block.preview.defaultContentEn,
        config: block.preview.defaultConfig ?? {},
        ordering: 0,
        status: "ACTIVE",
        version: block.version
      }
    ],
    viewportHeight: thumbnailViewportHeight
  });
}

export function nextBlockPreviewInstance(current: number): number {
  return current + 1;
}

export function blockPreviewFrameKey(blockId: string, blockVersion: number, instance: number) {
  return `${blockId}-${blockVersion}-${instance}`;
}

export function notifyBlockPreviewFrameLoaded(
  target: { postMessage(message: unknown, targetOrigin: string): void } | null,
  origin: string,
  onAwaiting: () => void
) {
  onAwaiting();
  notifyPreviewParentReady(target, origin);
}

export function postBlockPreviewPayloadIfReady(
  ready: boolean,
  target: { postMessage(message: unknown, targetOrigin: string): void } | null,
  origin: string,
  payload: PreviewPayload
) {
  if (!ready || !target || origin === "null") return false;
  target.postMessage({ payload, type: previewMessageTypes.page }, origin);
  return true;
}

export function BlockPreviewFailure({ onRetry }: Readonly<{ onRetry: () => void }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <span className="block-preview-thumbnail__fallback">
      <span>{t("pageBuilder.preview.unavailable")}</span>
      <button onClick={onRetry} type="button">
        {t("pageBuilder.actions.retryPreview")}
      </button>
    </span>
  );
}

export function BlockPreviewThumbnail({
  block,
  previewBaseUrl
}: Readonly<{ block: PreviewBlockSummary; previewBaseUrl: string }>) {
  const { locale, t } = useOptionalAdminI18n();
  const { preference: adminColorScheme } = useAdminColorScheme();
  const { rootRef, shouldLoad } = useApproachViewport();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [frameScale, setFrameScale] = useState(0.2);
  const [instance, setInstance] = useState(0);
  const lastPostedPayloadRef = useRef<PreviewPayload | null>(null);
  const payload = useMemo(
    () => buildBlockThumbnailPayload(block, locale, adminColorScheme),
    [adminColorScheme, block.id, block.preview, block.version, locale]
  );
  const iframeUrl = usePreviewUrl(previewBaseUrl, locale, 0, block.key);
  const iframeOrigin = useMemo(() => new URL(iframeUrl).origin, [iframeUrl]);
  const title = t("pageBuilder.preview.thumbnailTitle", {
    name: localizedBlockName(block, locale)
  });

  useEffect(() => {
    setFailed(false);
    setReady(false);
  }, [block.id, block.version]);

  useEffect(() => {
    if (!shouldLoad || !rootRef.current) return;
    const root = rootRef.current;
    const measure = () => setFrameScale(root.clientWidth / thumbnailViewportWidth);
    measure();
    if (!("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [instance, rootRef, shouldLoad]);

  const postPayload = useCallback(() => {
    if (
      postBlockPreviewPayloadIfReady(
        true,
        iframeRef.current?.contentWindow ?? null,
        iframeOrigin,
        payload
      )
    ) {
      lastPostedPayloadRef.current = payload;
    }
    setReady(true);
  }, [iframeOrigin, payload]);

  usePreviewBridge({
    iframeRef,
    origin: iframeOrigin,
    onError: () => setFailed(true),
    onHeight: () => undefined,
    onReady: postPayload,
    onSelect: () => undefined
  });

  useEffect(() => {
    if (lastPostedPayloadRef.current === payload) return;
    if (
      postBlockPreviewPayloadIfReady(
        ready,
        iframeRef.current?.contentWindow ?? null,
        iframeOrigin,
        payload
      )
    ) {
      lastPostedPayloadRef.current = payload;
    }
  }, [iframeOrigin, payload, ready]);

  const retry = () => {
    setFailed(false);
    setReady(false);
    lastPostedPayloadRef.current = null;
    setInstance(nextBlockPreviewInstance);
  };

  return (
    <div
      className="block-preview-thumbnail"
      data-preview-source="projection"
      ref={rootRef}
      title={title}
    >
      {!shouldLoad ? (
        <PreviewLoading />
      ) : failed ? (
        <BlockPreviewFailure onRetry={retry} />
      ) : (
        <>
          <iframe
            aria-hidden="true"
            className="block-preview-thumbnail__frame"
            data-preview-instance={instance}
            key={blockPreviewFrameKey(block.id, block.version, instance)}
            loading="lazy"
            onError={() => setFailed(true)}
            onLoad={() =>
              notifyBlockPreviewFrameLoaded(
                iframeRef.current?.contentWindow ?? null,
                iframeOrigin,
                () => setReady(false)
              )
            }
            ref={iframeRef}
            src={iframeUrl}
            style={{ transform: `scale(${frameScale})` }}
            tabIndex={-1}
            title={title}
          />
          {!ready ? <PreviewLoading /> : null}
        </>
      )}
    </div>
  );
}

export function BlockPickerPreviewThumbnail({
  block,
  loadBlockDefinition,
  previewBaseUrl
}: Readonly<{
  block: BlockOption;
  loadBlockDefinition: LoadBlockDefinition;
  previewBaseUrl: string;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const { rootRef, shouldLoad } = useApproachViewport(true);
  const [definition, setDefinition] = useState<PreviewBlockSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!shouldLoad || definition || failed) return;
    let active = true;
    // Skip transient cards when typing or scrolling through the catalogue.
    const timer = window.setTimeout(() => {
      void resolveBlockPreview(loadBlockDefinition, block.id).then((result) => {
        if (!active) return;
        if (result.status === "error") setFailed(true);
        else setDefinition(blockDefinitionToPreviewSummary(result.block));
      });
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [block.id, definition, failed, loadBlockDefinition, shouldLoad]);

  return (
    <div ref={rootRef}>
      {shouldLoad && definition ? (
        <BlockPreviewThumbnail block={definition} previewBaseUrl={previewBaseUrl} />
      ) : (
        <div
          className="block-preview-thumbnail"
          title={t("pageBuilder.preview.thumbnailTitle", {
            name: localizedBlockName(block, locale)
          })}
        >
          {failed ? <BlockPreviewFailure onRetry={() => setFailed(false)} /> : <PreviewLoading />}
        </div>
      )}
    </div>
  );
}

function PreviewLoading() {
  return (
    <span aria-hidden className="block-preview-thumbnail__loading">
      <span />
      <span />
      <span />
    </span>
  );
}

function useApproachViewport(releaseWhenHidden = false) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!("IntersectionObserver" in window)) {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.at(-1)?.isIntersecting ?? false;
        if (releaseWhenHidden) {
          setShouldLoad(visible);
          return;
        }
        if (!visible) return;
        setShouldLoad(true);
        observer.disconnect();
      },
      { rootMargin: "180px" }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [releaseWhenHidden]);
  return { rootRef, shouldLoad };
}
