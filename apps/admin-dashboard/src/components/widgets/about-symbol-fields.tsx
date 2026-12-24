import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../lib/types";
import { ColorInput } from "./background/background-inputs";
import { BenefitSymbolPicker } from "./benefit-symbol-picker";

export function AboutSymbolFields({
  accent,
  itemId,
  shared,
  onChange
}: Readonly<{
  accent: boolean;
  itemId: string;
  shared: JsonObject;
  onChange: (next: JsonObject) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const backdrop = shared.showBackground !== false;
  return (
    <>
      <BenefitSymbolPicker
        mediaPath={[accent ? "accents" : "bullets", itemId, "iconMediaId"]}
        iconKey={String(shared.iconKey || "")}
        iconColor={String(shared.iconColor || "")}
        iconMediaId={String(shared.iconMediaId || "")}
        defaultColor="hero"
        defaultIcon={accent ? "badge-check" : "check"}
        onChange={(values) =>
          onChange(
            Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value ?? ""]))
          )
        }
      />
      {accent ? (
        <>
          <label className="editor-checkbox">
            <input
              type="checkbox"
              checked={backdrop}
              onChange={(event) => onChange({ showBackground: event.currentTarget.checked })}
            />
            <span>{t("widgets.about.accentBackdrop")}</span>
          </label>
          {backdrop ? (
            <div className="stack">
              <ColorInput
                color={String(shared.backgroundColor || sectionColorPresets[0])}
                label={t("widgets.about.accentColor")}
                onChange={(backgroundColor) => onChange({ backgroundColor })}
                onReset={
                  shared.backgroundColor ? () => onChange({ backgroundColor: "" }) : undefined
                }
              />
            </div>
          ) : null}
        </>
      ) : null}
    </>
  );
}
