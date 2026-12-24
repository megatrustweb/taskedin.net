"use client";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import type { LocalizedFieldLanguage } from "../../components/localized-field";
import { ColorInput } from "../../components/widgets/background/background-inputs";
import { BlockIconPicker } from "../../components/widgets/block-icon-picker";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { PopupMediaPicker } from "./popup-media-picker";
import type { PopupBenefitForm, PopupFormState } from "./popup-editor-state";

export function PopupBenefitSymbol({
  language,
  form,
  row,
  update,
  onLanguageChange,
  canReadMedia
}: Readonly<{
  language: LocalizedFieldLanguage;
  form: PopupFormState;
  row: PopupBenefitForm;
  update: (change: Partial<PopupBenefitForm>) => void;
  onLanguageChange: (code: LocalizedFieldLanguage) => void;
  canReadMedia: boolean;
}>) {
  const { t } = useOptionalAdminI18n();
  const mediaId = (language === "ar" ? row.mediaIdAr : row.mediaIdEn) || row.sharedMediaId;
  const withIcon = (iconKey?: PopupBenefitForm["iconKey"]) =>
    update({ iconKey, sharedMediaId: undefined, mediaIdAr: undefined, mediaIdEn: undefined });
  return (
    <>
      <BlockIconPicker
        label={t("widgets.benefits.icon")}
        value={row.iconKey ?? "badge-check"}
        onChange={(key) => {
          if (isBlockIconKey(key)) withIcon(key);
        }}
        onReset={() => withIcon()}
      />
      {!mediaId && (
        <ColorInput
          label={t("widgets.benefits.color")}
          color={row.iconColor || sectionColorPresets[0]}
          onChange={(iconColor) => update({ iconColor })}
          onReset={row.iconColor ? () => update({ iconColor: undefined }) : undefined}
        />
      )}
      {canReadMedia ? (
        <PopupMediaPicker
          benefitId={row.id}
          language={language}
          onLanguageChange={onLanguageChange}
          value={{
            ...form,
            mediaIdAr: row.mediaIdAr ?? "",
            mediaIdEn: row.mediaIdEn ?? "",
            sharedMediaId: row.sharedMediaId ?? "",
            imageAlt: { ar: "", en: "" }
          }}
          onChange={({ sharedMediaId, mediaIdAr, mediaIdEn }) =>
            update({ sharedMediaId, mediaIdAr, mediaIdEn })
          }
        />
      ) : (
        <small>{t("popups.access.media")}</small>
      )}
    </>
  );
}
