import { Laptop, Monitor, Smartphone, Tablet } from "lucide-react";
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
