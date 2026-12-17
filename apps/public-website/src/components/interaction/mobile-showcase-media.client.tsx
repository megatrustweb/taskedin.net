"use client";

import { memo, useEffect, useRef, type ReactNode } from "react";

import { observeHomeItems } from "./home-item-motion";
import { useMagneticPhone } from "./use-magnetic-phone";

function MobileShowcaseMediaComponent({ children }: Readonly<{ children: ReactNode }>) {
  const mediaRef = useRef<HTMLDivElement>(null);
  useMagneticPhone(mediaRef, ".home-section.home-section--app_store_links--mobileShowcase");
  useEffect(() => {
    const layout = mediaRef.current?.closest<HTMLElement>(".home-app-layout--mobile-showcase");
    if (!layout) return;
    return observeHomeItems(
      layout,
      ".home-app-layout__media, .home-app-layout__copy .cms-section-heading > *, .home-store-badges, .download-qr",
      "showcaseReveal"
    );
  }, []);

  return (
    <div className="home-app-layout__media">
      <div
        className="home-mobile-showcase__magnetic-media"
        data-interaction="magnetic-phone"
        ref={mediaRef}
      >
        {children}
      </div>
    </div>
  );
}

export const MobileShowcaseMedia = memo(MobileShowcaseMediaComponent);
