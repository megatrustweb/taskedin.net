import { cache } from "react";

import { getPublicPageByPath } from "../lib/api-client";

// Metadata, the page and the root not-found boundary render concurrently.
// Reuse the same decoded and validated response only within this render.
export const publicRouteData = cache(getPublicPageByPath);
