import type { WidgetConfig } from "../types";
import { bilingualText } from "./base-fields";

export { AboutWidgetEditor } from "../../../../components/widgets/about-widget-editor";
export { isAboutWidgetPreset } from "../../../../components/widgets/about-widget-editor-config";

export const aboutSectionConfigs: Record<string, WidgetConfig> = {
  media_gallery: {
    title: "Media Gallery",
    fields: [
      bilingualText("title", "Title"),
      { key: "displayStyle", label: "Display style", kind: "text", target: "config" }
    ],
    repeatedJson: ["mediaItems"]
  }
};
