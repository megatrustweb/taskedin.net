import { useEffect, useRef, useState } from "react";
import { GlobalTooltip } from "../../../components/global-tooltip";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { viewportModes } from "./preview-viewports";

type Device = (typeof viewportModes)[number];
export const minimumZoom = 0.15;
export const maximumZoom = 1;
const zoomStep = 0.1;

// Keep both sides of the preview border visible. A manual zoom deliberately
// permits horizontal scrolling until the author chooses a viewport again.
export function fitPreviewZoom(width: number, device: Device) {
  if (width <= 2) return device.zoom;
  const fit = Math.floor(((width - 2) * 100) / device.width) / 100;
  return Math.max(minimumZoom, Math.min(device.zoom, fit));
}

export function usePreviewViewport() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [compact, setCompact] = useState(false);
  const [choice, setChoice] = useState<Device | null>(null);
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

  function selectViewport(next: Device) {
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
  changeViewport
}: Readonly<{ viewport: Device["key"]; changeViewport: (device: Device) => void }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div
      aria-label={t("pageBuilder.preview.width")}
      className="visual-viewport-switcher"
      role="group"
    >
      {viewportModes.map((mode) => {
        const Icon = mode.icon;
        const label = t(mode.labelKey);
        return (
          <GlobalTooltip content={`${label} - ${mode.width}px`} key={mode.key}>
            <button
              aria-label={t("pageBuilder.preview.frameTitle", { viewport: label })}
              aria-pressed={viewport === mode.key}
              className={viewport === mode.key ? "is-active" : ""}
              onClick={() => changeViewport(mode)}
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
