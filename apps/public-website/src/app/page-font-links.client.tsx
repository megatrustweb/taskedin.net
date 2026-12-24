"use client";

import type { FontHint } from "./home-font-hints.server";

// Rendering these links into the HTML head keeps the response header's
// first connections available for blocking styles on mobile HTTP/1.1.
export function PageFontLinks({ hints }: Readonly<{ hints: readonly FontHint[] }>) {
  return hints.map(({ href, fetchPriority }) => (
    <link
      key={href}
      rel="preload"
      as="font"
      type="font/woff2"
      crossOrigin="anonymous"
      fetchPriority={fetchPriority}
      href={href}
    />
  ));
}
