"use client";

import { resolvePricingModuleIcon } from "@taskedin/shared-types-validation/block-icons";
import { useEffect, useState } from "react";
import { icons } from "../../components/widgets/block-icon-catalog";
import { useAuth } from "../../lib/auth-context";
import { mediaFileTypeFor, resolveMediaUrl } from "../../lib/media-picker";
import { hasPermission } from "../../lib/rbac";
import type { PricingModule } from "../../lib/types";
import styles from "./pricing-catalog.module.css";

export type ModuleImages = ReadonlyMap<string, string>;

export function useModuleImages(
  modules: PricingModule[],
  features: readonly { iconMediaId?: string }[] = []
) {
  const { api, staff } = useAuth();
  const canRead = hasPermission(staff, "media.read");
  const [images, setImages] = useState<ModuleImages>();
  const key = [
    ...new Set(
      [...modules, ...features].flatMap((item) => (item.iconMediaId ? [item.iconMediaId] : []))
    )
  ]
    .sort()
    .join("\u0000");
  useEffect(() => {
    if (!canRead || !key) return;
    let current = true;
    void api
      .mediaOptions()
      .then((records) => {
        if (!current) return;
        const ids = new Set(key.split("\u0000"));
        const images = new Map<string, string>();
        for (const record of records) {
          if (ids.has(record.id) && mediaFileTypeFor(record) === "IMAGE")
            images.set(record.id, resolveMediaUrl(record));
        }
        setImages(images);
      })
      .catch(() => {
        /* Fallback icons remain usable if the media library is unavailable. */
      });
    return () => {
      current = false;
    };
  }, [api, canRead, key]);
  return canRead ? images : undefined;
}

export function PricingModuleIcon({
  item,
  images
}: Readonly<{
  item: Pick<PricingModule, "nameAr" | "nameEn" | "iconKey" | "iconMediaId">;
  images?: ModuleImages;
}>) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const src = item.iconMediaId && images?.get(item.iconMediaId);
  const icon = resolvePricingModuleIcon(item);
  const Glyph = icons[icon];
  return (
    <span className={styles.icon} aria-hidden="true" data-module-icon={icon}>
      {src && src !== failedSrc ? (
        <img
          src={src}
          width={20}
          height={20}
          loading="lazy"
          alt=""
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <Glyph size={18} />
      )}
    </span>
  );
}
