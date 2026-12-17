import { blockFamilies, getBlockMetadata } from "@taskedin/shared-types-validation";
import { Badge, Field, FilterSelectInput } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { adminDomainLabelKeys } from "../../../i18n/domain-labels";
import type { AdminTranslator } from "../../../i18n/translator";
import { pagePurposeLabel } from "../page-builder-localization";
import type { BlockSummary, PagePurpose } from "../types";
import styles from "./block-catalog.module.css";

function sourceLabel(value: string, translator: Pick<AdminTranslator, "t">) {
  const purpose = value.toUpperCase();
  if (purpose === "CUSTOM") return translator.t("pageBuilder.blocks.source.custom");
  return Object.hasOwn(adminDomainLabelKeys, `pagePurpose.${purpose}`)
    ? pagePurposeLabel(purpose as PagePurpose, translator)
    : value;
}

export function BlockFilters({
  categories,
  category,
  family,
  onCategory,
  onFamily
}: Readonly<{
  categories: string[];
  category: string;
  family: string;
  onCategory: (value: string) => void;
  onFamily: (value: string) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  return (
    <>
      <Field className="filter-select-field" label={t("pageBuilder.blocks.family")}>
        <FilterSelectInput value={family} onChange={(event) => onFamily(event.target.value)}>
          <option value="">{t("pageBuilder.blocks.filters.allFamilies")}</option>
          {Object.entries(blockFamilies).map(([value, label]) => (
            <option key={value} value={value}>
              {label[locale]}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
      <Field className="filter-select-field" label={t("pageBuilder.blocks.category")}>
        <FilterSelectInput value={category} onChange={(event) => onCategory(event.target.value)}>
          <option value="">{t("pageBuilder.blocks.filters.allCategories")}</option>
          {categories.map((value) => (
            <option key={value} value={value}>
              {sourceLabel(value, translator)}
            </option>
          ))}
        </FilterSelectInput>
      </Field>
    </>
  );
}

export function BlockDescription({
  block
}: Readonly<{
  block: Pick<BlockSummary, "key" | "descriptionAr" | "descriptionEn">;
}>) {
  const { locale } = useOptionalAdminI18n();
  const field = locale === "ar" ? "descriptionAr" : "descriptionEn";
  const description = block[field] ?? getBlockMetadata(block.key)?.[field];
  return description ? <small className={styles.description}>{description}</small> : null;
}

export function BlockLabels({
  block
}: Readonly<{ block: Pick<BlockSummary, "key" | "category"> }>) {
  const translator = useOptionalAdminI18n();
  const family = getBlockMetadata(block.key)?.family;
  return (
    <span className={styles.labels}>
      {family ? <Badge>{blockFamilies[family][translator.locale]}</Badge> : null}
      <span>{sourceLabel(block.category, translator)}</span>
    </span>
  );
}
