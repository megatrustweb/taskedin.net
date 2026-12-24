import { useEffect, useRef, useState } from "react";
import { GlobalTooltip } from "../../../components/global-tooltip";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  responsiveModes,
  viewportModes,
  windowViewport,
  type PreviewDevice
} from "./preview-viewports";

export const minimumZoom = 0.15;
export const maximumZoom = 1;
const zoomStep = 0.1;

// Keep both sides of the preview border visible. A manual zoom deliberately
// permits horizontal scrolling until the author chooses a viewport again.
export function fitPreviewZoom(width: number, device: PreviewDevice) {
  if (width <= 2) return device.zoom;
  const fit = Math.floor(((width - 2) * 100) / device.width) / 100;
  return Math.max(minimumZoom, Math.min(device.zoom, fit));
}

export function usePreviewViewport() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [compact, setCompact] = useState(false);
  const [choice, setChoice] = useState<PreviewDevice | null>(null);
  const [manual, setManual] = useState<number | null>(null);
  const selectedViewport = choice ?? viewportModes[compact ? 0 : 3];
  const zoom = manual ?? fitPreviewZoom(width, selectedViewport);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const phone = window.matchMedia("(max-width: 599px)");
    const sync = () => setCompact(phone.matches);
    sync();
    phone.addEventListener("change", sync);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(scroller);
    return () => {
      phone.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  const followWindow =
    choice && "followWindow" in choice && choice.followWindow ? choice.key : null;
  useEffect(() => {
    if (!followWindow) return;
    const sync = () =>
      setChoice(windowViewport(followWindow, window.innerWidth, window.innerHeight));
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [followWindow]);

  function selectViewport(next: PreviewDevice) {
    setChoice(next);
    setManual(null);
  }

  function adjustZoom(direction: -1 | 1) {
    setChoice(selectedViewport);
    setManual((current) => {
      const next = Math.round(((current ?? zoom) + direction * zoomStep) * 100) / 100;
      return Math.min(maximumZoom, Math.max(minimumZoom, next));
    });
  }

  return { selectedViewport, scrollerRef, zoom, selectViewport, adjustZoom };
}

export function PreviewViewportSwitcher({
  viewport,
  responsive = false,
  changeViewport
}: Readonly<{
  viewport: PreviewDevice["key"];
  responsive?: boolean;
  changeViewport: (device: PreviewDevice) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const modes = responsive ? responsiveModes : viewportModes;
  return (
    <div
      aria-label={t("pageBuilder.preview.width")}
      className="visual-viewport-switcher"
      role="group"
    >
      {modes.map((mode) => {
        const Icon = mode.icon;
        const label = t(mode.labelKey);
        const adaptive = responsive && (mode.key === "responsive" || mode.key === "wide");
        return (
          <GlobalTooltip
            content={
              adaptive
                ? t(
                    mode.key === "wide"
                      ? "pageBuilder.preview.matchWide"
                      : "pageBuilder.preview.matchWindow"
                  )
                : `${label} · ${mode.width} × ${mode.height}`
            }
            key={mode.key}
          >
            <button
              aria-label={t("pageBuilder.preview.frameTitle", { viewport: label })}
              aria-pressed={viewport === mode.key}
              className={viewport === mode.key ? "is-active" : ""}
              onClick={() =>
                changeViewport(
                  adaptive ? windowViewport(mode.key, window.innerWidth, window.innerHeight) : mode
                )
              }
              type="button"
            >
              <Icon aria-hidden size={17} />
              <span>{label}</span>
            </button>
          </GlobalTooltip>
        );
      })}
    </div>
  );
}
