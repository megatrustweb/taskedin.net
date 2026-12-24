import { ExternalLink, Globe2, PanelsTopLeft } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import type { SupportedLanguage } from "../../lib/types";
import { linkDetails, previewDestination } from "./preview-destination";
import { previewPage, type PreviewCache } from "./preview-page";
import { previewDocument, renderSnapshot } from "./preview-snapshot";
import styles from "./link-preview.module.css";

type State = "loading" | "ready" | "external" | "unavailable";

type Props = Readonly<{
  language: SupportedLanguage;
  link: HTMLAnchorElement;
  cache: PreviewCache;
}>;

function positionCard(card: HTMLElement, link: HTMLAnchorElement) {
  const rect = link.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const margin = 10;
  const above = rect.top > height - rect.bottom;
  const available = (above ? rect.top : height - rect.bottom) - margin * 2;
  card.style.maxHeight = Math.max(available, Math.min(120, height - margin * 2)) + "px";
  const center = (rect.left + rect.right - card.offsetWidth) / 2;
  const left = Math.max(margin, Math.min(width - card.offsetWidth - margin, center));
  const top = above ? rect.top - card.offsetHeight - margin : rect.bottom + margin;
  card.style.left = left + "px";
  card.style.top = Math.max(margin, Math.min(height - card.offsetHeight - margin, top)) + "px";
  card.dataset.side = above ? "above" : "below";
}

export function LinkPreviewCard({ language, link, cache }: Props) {
  const destination = previewDestination(link.href, location);
  const details = linkDetails(link);
  if (!destination || !details.title) return null;
  return <Preview {...{ language, link, cache, destination, details }} />;
}

function frameDocument(frame: HTMLIFrameElement, signal: AbortSignal) {
  return new Promise<Document>((resolve) => {
    function ready() {
      const doc = frame.contentDocument;
      if (doc?.body?.hasAttribute("inert")) resolve(doc);
    }
    frame.addEventListener("load", ready, { once: true, signal });
    ready();
  });
}

function Preview({
  language,
  link,
  cache,
  destination,
  details
}: Props & {
  destination: NonNullable<ReturnType<typeof previewDestination>>;
  details: ReturnType<typeof linkDetails>;
}) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<State>(destination.path ? "loading" : "external");
  const [title, setTitle] = useState(details.title);
  const arabic = language === "ar";
  const previewLabel = arabic ? "معاينة الصفحة" : "Page preview";
  const hasFrame = state === "ready" || state === "loading";

  useLayoutEffect(() => {
    const previous = link.getAttribute("aria-describedby");
    link.setAttribute("aria-describedby", [previous, id].filter(Boolean).join(" "));
    return () => {
      if (previous) link.setAttribute("aria-describedby", previous);
      else link.removeAttribute("aria-describedby");
    };
  }, [id, link]);

  useLayoutEffect(() => {
    if (!card.current) return;
    positionCard(card.current, link);
    const image = frame.current;
    if (image?.parentElement) {
      image.style.transform = "scale(" + image.parentElement.clientWidth / image.offsetWidth + ")";
    }
  }, [link, state, title]);

  useEffect(() => {
    const path = destination.path;
    const image = frame.current;
    if (!path || !image) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setState("unavailable");
    }, 12_000);
    async function load(path: string, image: HTMLIFrameElement) {
      try {
        const [page, target] = await Promise.all([
          previewPage(path, controller.signal, cache),
          frameDocument(image, controller.signal)
        ]);
        if (controller.signal.aborted) return;
        await renderSnapshot(target, page);
        if (controller.signal.aborted) return;
        if (page.title) setTitle(page.title);
        setState("ready");
      } catch {
        cache.delete(path);
        if (!controller.signal.aborted) setState("unavailable");
      } finally {
        window.clearTimeout(timeout);
      }
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(path, image);
    });
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [cache, destination.path]);

  return (
    <div
      ref={card}
      id={id}
      role="tooltip"
      data-link-preview=""
      data-preview-state={state}
      className={styles.card}
    >
      {hasFrame && (
        <div className={styles.window}>
          {state === "loading" && (
            <span>{arabic ? "جارٍ تحميل المعاينة…" : "Loading preview…"}</span>
          )}
          <iframe
            ref={frame}
            aria-hidden="true"
            title={previewLabel}
            inert
            tabIndex={-1}
            sandbox="allow-same-origin"
            referrerPolicy="no-referrer"
            srcDoc={previewDocument}
          />
        </div>
      )}
      <div className={styles.copy}>
        <span className={styles.mark} aria-hidden="true">
          {!hasFrame && details.image ? (
            <img src={details.image} alt="" />
          ) : state === "external" ? (
            <Globe2 />
          ) : (
            <PanelsTopLeft />
          )}
        </span>
        <div className={styles.text}>
          <strong dir="auto">{title}</strong>
          {!hasFrame && details.description && <p dir="auto">{details.description}</p>}
          <div className={styles.host}>
            <bdi dir="ltr">{destination.host}</bdi>
            {state === "external" && <ExternalLink aria-hidden="true" size={14} />}
          </div>
          {state === "unavailable" && (
            <p>{arabic ? "المعاينة غير متاحة" : "Preview unavailable"}</p>
          )}
        </div>
      </div>
    </div>
  );
}
