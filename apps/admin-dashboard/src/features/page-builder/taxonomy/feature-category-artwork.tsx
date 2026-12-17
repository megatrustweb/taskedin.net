"use client";

import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import type { AdminField } from "../../../components/admin/collection-manager-config";
import { MediaPicker } from "../../../components/media/media-picker";
import { BlockIconPicker } from "../../../components/widgets/block-icon-picker";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import styles from "./taxonomy-editor.module.css";

export const categoryArtworkFields: AdminField[] = [
  { key: "imageMediaId", label: "Category image", clearable: true },
  { key: "iconMediaId", label: "Category icon", clearable: true },
  { key: "iconKey", label: "Gallery icon", defaultValue: "layers" }
];

export function FeatureCategoryArtwork({
  form,
  onChange
}: Readonly<{
  form: Record<string, string>;
  onChange: (patch: Record<string, string>) => void;
}>) {
  const { t } = useAdminI18n();
  return (
    <div className={styles.artwork}>
      <MediaPicker
        allowedCategories={["IMAGE", "OG_IMAGE"]}
        label={t("content.taxonomy.image")}
        recommendedSize="1200 × 900"
        value={form.imageMediaId ?? ""}
        onChange={(imageMediaId) => onChange({ imageMediaId })}
      />
      <div className={styles.icon}>
        <MediaPicker
          allowedCategories={["ICON", "IMAGE", "LOGO"]}
          label={t("content.taxonomy.icon")}
          recommendedSize="96 × 96"
          value={form.iconMediaId ?? ""}
          onChange={(iconMediaId) => onChange({ iconMediaId })}
        />
        <BlockIconPicker
          label={t("content.taxonomy.galleryIcon")}
          value={form.iconMediaId ? "" : form.iconKey || "layers"}
          onChange={(iconKey) => {
            if (isBlockIconKey(iconKey)) onChange({ iconKey, iconMediaId: "" });
          }}
        />
        {form.iconMediaId ? (
          <small className="muted">{t("content.taxonomy.galleryHint")}</small>
        ) : null}
      </div>
    </div>
  );
}
