"use client";

import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { useState } from "react";
import type { LocalizedListItem } from "../../components/admin/pricing-plan-form";
import { MediaPicker } from "../../components/media/media-picker";
import { BlockIconPicker } from "../../components/widgets/block-icon-picker";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { PricingModuleIcon, type ModuleImages } from "./pricing-module-icon";
import styles from "./pricing-catalog.module.css";

export function PricingFeatureIcon({
  item,
  images
}: Readonly<{ item: LocalizedListItem; images?: ModuleImages }>) {
  return (
    <PricingModuleIcon
      item={{
        nameAr: item.ar,
        nameEn: item.en,
        iconKey: item.iconKey ?? "badge-check",
        iconMediaId: item.iconMediaId
      }}
      images={images}
    />
  );
}

export function PricingFeatureArt({
  item,
  images,
  update
}: Readonly<{
  item: LocalizedListItem;
  images?: ModuleImages;
  update: (next: LocalizedListItem) => void;
}>) {
  const { t } = useAdminI18n();
  const { staff } = useAuth();
  const [open, setOpen] = useState(false);
  const { iconKey, iconMediaId, ...manual } = item;
  return (
    <div className={styles.featureArt}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <PricingFeatureIcon item={item} images={images} />
        {t("pricing.plans.featureIcon")}
      </button>
      {open && (
        <div className={styles.pair}>
          <BlockIconPicker
            label={t("pricing.modules.icon")}
            value={iconKey ?? "badge-check"}
            onChange={(key) => {
              if (isBlockIconKey(key)) update({ ...manual, iconKey: key });
            }}
            onReset={() => update(manual)}
          />
          {hasPermission(staff, "media.read") && (
            <MediaPicker
              label={t("pricing.plans.featureImage")}
              recommendedSize="96 × 96"
              allowedCategories={["IMAGE", "ICON", "LOGO"]}
              value={iconMediaId ?? ""}
              onChange={(next) => update({ ...item, iconMediaId: next })}
            />
          )}
        </div>
      )}
    </div>
  );
}
