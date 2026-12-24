import { Laptop, Monitor, Scaling, Smartphone, Tablet } from "lucide-react";
import type { AdminMessageKey } from "../../../i18n/messages/catalog";

export const viewportModes = [
  {
    height: 844,
    key: "mobile",
    labelKey: "pageBuilder.preview.viewport.mobile",
    width: 390,
    zoom: 0.9,
    icon: Smartphone
  },
  {
    height: 1024,
    key: "tablet",
    labelKey: "pageBuilder.preview.viewport.tablet",
    width: 768,
    zoom: 0.7,
    icon: Tablet
  },
  {
    height: 768,
    key: "laptop",
    labelKey: "pageBuilder.preview.viewport.laptop",
    width: 1024,
    zoom: 0.6,
    icon: Laptop
  },
  {
    height: 900,
    key: "desktop",
    labelKey: "pageBuilder.preview.viewport.desktop",
    width: 1440,
    zoom: 0.5,
    icon: Monitor
  },
  {
    height: 960,
    key: "wide",
    labelKey: "pageBuilder.preview.viewport.wide",
    width: 1728,
    zoom: 0.4,
    icon: Monitor
  }
] as const satisfies readonly {
  height: number;
  icon: typeof Monitor;
  key: string;
  labelKey: AdminMessageKey;
  width: number;
  zoom: number;
}[];

export const viewportBounds = {
  width: { min: 320, max: 3840 },
  height: { min: 240, max: 3840 }
};

function dimension(value: number, axis: keyof typeof viewportBounds) {
  const { min, max } = viewportBounds[axis];
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min;
}

export function responsiveViewport(width: number, height: number, followWindow = false) {
  return {
    followWindow,
    height: dimension(height, "height"),
    icon: Scaling,
    key: "responsive",
    labelKey: "pageBuilder.preview.viewport.responsive",
    width: dimension(width, "width"),
    zoom: 1
  } as const;
}

// A fixed 1728px canvas can wrap headings that fit at the actual desktop
// width. Keep the sample dimensions only when emulating Wide on a smaller screen.
export function windowViewport(key: "wide" | "responsive", width: number, height: number) {
  if (key === "responsive") return responsiveViewport(width, height, true);
  const preset = viewportModes[4];
  return {
    ...preset,
    followWindow: true,
    width: width >= 1600 ? dimension(width, "width") : preset.width,
    height: width >= 1600 ? dimension(height, "height") : preset.height
  } as const;
}

export type PreviewDevice = (typeof viewportModes)[number] | ReturnType<typeof windowViewport>;

export const responsiveModes = [
  ...viewportModes,
  responsiveViewport(viewportModes[3].width, viewportModes[3].height)
] as const;
