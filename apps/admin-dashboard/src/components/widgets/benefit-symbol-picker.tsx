"use client";

import { isBlockIconKey, type BlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";

import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { ColorInput } from "./background/background-inputs";
import { BlockIconPicker } from "./block-icon-picker";

export function BenefitSymbolPicker({
  mediaPath,
  iconKey,
  iconMediaId,
  iconColor,
  defaultColor,
  defaultIcon = "badge-check",
  onChange
}: Readonly<{
  iconKey?: string;
  mediaPath: readonly string[];
  iconMediaId?: string;
  iconColor?: string;
  defaultColor?: "hero" | "banner";
  defaultIcon?: string;
  onChange: (next: { iconKey?: BlockIconKey; iconMediaId?: string; iconColor?: string }) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <>
      <div className="stack">
        <BlockIconPicker
          label={t("widgets.benefits.icon")}
          value={iconKey || defaultIcon}
          onChange={(key) => {
            if (isBlockIconKey(key)) onChange({ iconKey: key, iconMediaId: "" });
          }}
          onReset={() => onChange({ iconKey: undefined, iconMediaId: "" })}
        />
        {defaultColor && !iconMediaId ? (
          <>
            <ColorInput
              label={t("widgets.benefits.color")}
              color={iconColor || sectionColorPresets[defaultColor === "hero" ? 0 : 1]}
              onChange={(color) => onChange({ iconColor: color })}
              onReset={iconColor ? () => onChange({ iconColor: "" }) : undefined}
            />
          </>
        ) : null}
      </div>
      <div className="stack">
        <CompositionImagePicker
          mediaPath={mediaPath}
          label={t("common.benefitMedia")}
          recommendedSize="96 × 96"
          value={iconMediaId ?? ""}
          onChange={(mediaId) => onChange({ iconMediaId: mediaId })}
        />
        <small className="muted">{t("widgets.benefits.imageHint")}</small>
      </div>
    </>
  );
}
