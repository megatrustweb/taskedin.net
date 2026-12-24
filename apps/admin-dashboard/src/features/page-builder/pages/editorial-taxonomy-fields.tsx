"use client";

import { useId } from "react";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { Field, SelectInput } from "../../../components/ui";

type Taxon = { id: string; nameAr: string; nameEn: string };

export function EditorialCategoryField({
  categories,
  categoryId,
  onChange,
  feature = false,
  required = false
}: Readonly<{
  categories: readonly Taxon[];
  categoryId: string;
  onChange: (id: string) => void;
  feature?: boolean;
  required?: boolean;
}>) {
  const { locale, t } = useAdminI18n();
  const id = useId();
  return (
    <Field
      htmlFor={id}
      label={t(
        feature || required ? "content.features.fields.category" : "content.blog.fields.category"
      )}
    >
      <SelectInput
        id={id}
        value={categoryId}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      >
        <option value="" disabled={required}>
          {t(required ? "content.features.selectCategory" : "content.blog.values.uncategorized")}
        </option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {locale === "ar"
              ? category.nameAr || category.nameEn
              : category.nameEn || category.nameAr}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}
