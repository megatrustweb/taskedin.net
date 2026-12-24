import { useState } from "react";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { responsiveViewport, viewportBounds } from "./preview-viewports";

function DimensionInput({
  axis,
  label,
  value,
  onChange
}: Readonly<{
  axis: keyof typeof viewportBounds;
  label: string;
  value: number;
  onChange: (next: number) => void;
}>) {
  const [draft, setDraft] = useState<string>();
  return (
    <input
      aria-label={label}
      type="number"
      inputMode="numeric"
      {...viewportBounds[axis]}
      value={draft ?? value}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={(event) => {
        const next = event.currentTarget.valueAsNumber;
        setDraft(undefined);
        if (Number.isFinite(next) && next !== value) onChange(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setDraft(undefined);
        } else if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}

export function PreviewDimensions({
  viewport,
  onChange
}: Readonly<{
  viewport: ReturnType<typeof responsiveViewport>;
  onChange: (next: ReturnType<typeof responsiveViewport>) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div
      className="visual-viewport-dimensions"
      dir="ltr"
      role="group"
      aria-label={t(viewport.labelKey)}
    >
      <DimensionInput
        axis="width"
        label={t("pageBuilder.preview.customWidth")}
        value={viewport.width}
        onChange={(width) => onChange(responsiveViewport(width, viewport.height))}
      />
      <span aria-hidden>×</span>
      <DimensionInput
        axis="height"
        label={t("pageBuilder.preview.customHeight")}
        value={viewport.height}
        onChange={(height) => onChange(responsiveViewport(viewport.width, height))}
      />
      <span aria-hidden>px</span>
    </div>
  );
}
