"use client";

import type { FeatureDraft } from "../../../components/admin/feature-pages";
import { LocalizedField } from "../../../components/localized-field";
import { MediaPicker } from "../../../components/media/media-picker";
import { Button, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { FeatureCategory } from "../../../lib/types";
import {
  publicFeatureIconKeys,
  type PublicFeatureIconKey
} from "@taskedin/shared-types-validation";
import { EditorialCategoryField } from "./editorial-taxonomy-fields";

export function FeatureCardFields({
  allowUnassigned = false,
  draft,
  titles,
  categories,
  onChange
}: Readonly<{
  allowUnassigned?: boolean;
  draft: FeatureDraft;
  titles: { titleAr: string; titleEn: string };
  categories: readonly FeatureCategory[];
  onChange: (change: Partial<FeatureDraft>) => void;
}>) {
  const { locale, t } = useAdminI18n();
  return (
    <div className="stack">
      <LocalizedField
        id="feature-card-name"
        initialLanguage={locale}
        label={t("content.features.fields.name")}
        onChange={(lang, value) => onChange(lang === "ar" ? { nameAr: value } : { nameEn: value })}
        required
        value={{ ar: draft.nameAr ?? titles.titleAr, en: draft.nameEn ?? titles.titleEn }}
      />
      {draft.nameAr !== undefined || draft.nameEn !== undefined ? (
        <div>
          <Button
            onClick={() => onChange({ nameAr: undefined, nameEn: undefined })}
            type="button"
            variant="secondary"
          >
            {t("content.features.actions.usePageTitle")}
          </Button>
        </div>
      ) : null}
      <LocalizedField
        id="feature-card-summary"
        initialLanguage={locale}
        kind="formattedText"
        label={t("content.features.fields.summary")}
        onChange={(lang, value) =>
          onChange(lang === "ar" ? { summaryAr: value } : { summaryEn: value })
        }
        required={draft.showOnIndex}
        value={{ ar: draft.summaryAr, en: draft.summaryEn }}
      />
      <div className="grid cols-2">
        <MediaPicker
          allowedCategories={["IMAGE", "OG_IMAGE"]}
          label={t("content.features.fields.image")}
          onChange={(imageMediaId) => onChange({ imageMediaId })}
          value={draft.imageMediaId}
        />
        <MediaPicker
          allowedCategories={["ICON", "IMAGE", "LOGO"]}
          label={t("content.features.fields.iconImage")}
          onChange={(iconMediaId) => onChange({ iconMediaId })}
          value={draft.iconMediaId}
        />
        <EditorialCategoryField
          categories={categories}
          categoryId={draft.categoryId}
          onChange={(categoryId) => onChange({ categoryId })}
          feature
          required={!allowUnassigned}
        />
        {!draft.iconMediaId ? (
          <Field label={t("content.features.fields.icon")} htmlFor="feature-card-icon">
            <SelectInput
              id="feature-card-icon"
              onChange={(event) =>
                onChange({ iconKey: event.target.value as PublicFeatureIconKey })
              }
              value={draft.iconKey}
            >
              {publicFeatureIconKeys.map((icon) => (
                <option key={icon} value={icon}>
                  {icon}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
      </div>
      <LocalizedField
        initialLanguage={locale}
        label={t("content.features.fields.ctaLabel")}
        onChange={(lang, value) =>
          onChange(lang === "ar" ? { ctaLabelAr: value } : { ctaLabelEn: value })
        }
        value={{ ar: draft.ctaLabelAr, en: draft.ctaLabelEn }}
      />
      <label className="feature-visibility-control">
        <input
          checked={draft.showOnIndex}
          onChange={(event) => onChange({ showOnIndex: event.target.checked })}
          type="checkbox"
        />
        {t("content.features.visibility.show")}
      </label>
    </div>
  );
}
