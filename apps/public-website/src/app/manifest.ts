import type { MetadataRoute } from "next";
import {
  TASKEDIN_FAVICON_PATH,
  TASKEDIN_FAVICON_SIZE,
  TASKEDIN_LIGHT_BROWSER_COLOR,
  TASKEDIN_NAME_EN,
  TASKEDIN_SITE_DESCRIPTION,
  TASKEDIN_SITE_NAME,
  TASKEDIN_THEME_COLOR
} from "../lib/site-metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: TASKEDIN_SITE_NAME,
    short_name: TASKEDIN_NAME_EN,
    description: TASKEDIN_SITE_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: TASKEDIN_LIGHT_BROWSER_COLOR,
    theme_color: TASKEDIN_THEME_COLOR,
    icons: [
      {
        src: TASKEDIN_FAVICON_PATH,
        sizes: TASKEDIN_FAVICON_SIZE,
        type: "image/png"
      }
    ]
  };
}
