import { featureDetailTemplates } from "@taskedin/shared-types-validation";
import { Plus } from "lucide-react";

import { Button, Field, SelectInput } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";

export function BlockPickerActions({
  count,
  submitting,
  layout,
  onLayoutChange,
  onSubmit
}: Readonly<{
  count: number;
  submitting: boolean;
  layout?: string;
  onLayoutChange: (value: string) => void;
  onSubmit: () => void;
}>) {
  const { locale, number, t } = useOptionalAdminI18n();
  const add = (
    <Button
      className={layout === undefined ? "block-picker-dialog__add-selected" : undefined}
      disabled={submitting || layout === ""}
      onClick={onSubmit}
      type="button"
    >
      <Plus aria-hidden size={18} /> {t("pageBuilder.actions.addSelected")} ({number(count)})
    </Button>
  );
  if (layout === undefined) return add;
  return (
    <div className="block-picker-dialog__layout">
      <Field label={t("widgets.featureDetail.addLayout")}>
        <SelectInput
          disabled={submitting}
          required
          value={layout}
          onChange={(event) => onLayoutChange(event.target.value)}
        >
          <option value="" disabled>
            {t("widgets.featureDetail.chooseLayout")}
          </option>
          {featureDetailTemplates.map((template) => (
            <option value={template.layout} key={template.key}>
              {locale === "ar" ? template.nameAr : template.nameEn}
            </option>
          ))}
        </SelectInput>
      </Field>
      {add}
    </div>
  );
}
