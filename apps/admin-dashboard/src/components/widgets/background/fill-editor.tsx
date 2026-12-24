import { useState } from "react";
import { ArrowLeftRight, Minus, PaintBucket, Plus } from "lucide-react";
import {
  sectionFillCss,
  sectionGradientPresets,
  type SectionFill,
  type SectionGradientStop
} from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { BackgroundHeading } from "./background-clipboard";
import { ColorInput, IconAction, RangeInput } from "./background-inputs";
import { chooseFill, addStop, type Gradient } from "./background-state";
import styles from "./background.module.css";
import fillStyles from "./fill.module.css";

export function FillEditor({
  fill,
  original,
  onChange
}: Readonly<{
  fill?: SectionFill;
  original?: SectionFill;
  onChange: (value: SectionFill | undefined) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const current = fill ?? original;
  const mode = fill?.type ?? "default";
  return (
    <section className={styles.group} aria-label={t("background.fill")}>
      <BackgroundHeading field="fill" current={current} customized={!!fill} onChange={onChange} />
      <div className={fillStyles.modes} role="group" aria-label={t("background.fill")}>
        {(["default", "solid", "linear", "radial"] as const).map((key) => (
          <button
            type="button"
            key={key}
            data-fill-mode={key}
            aria-pressed={mode === key}
            onClick={() => onChange(key === "default" ? undefined : chooseFill(key, current))}
          >
            {key === "default" ? <PaintBucket aria-hidden size={16} /> : <span aria-hidden />}
            {t(`background.${key}`)}
          </button>
        ))}
      </div>
      {!fill ? (
        original ? (
          <div className={fillStyles.default}>
            <span style={{ background: sectionFillCss(original) }} />
            <small>{t("background.inherited", { type: t(`background.${original.type}`) })}</small>
            <button type="button" onClick={() => onChange(original)}>
              {t("background.customize")}
            </button>
          </div>
        ) : (
          <small>{t("background.inherit")}</small>
        )
      ) : fill.type === "solid" ? (
        <ColorInput color={fill.color} onChange={(color) => onChange({ ...fill, color })} />
      ) : (
        <GradientEditor gradient={fill} onChange={onChange} />
      )}
    </section>
  );
}

function GradientEditor({
  gradient,
  onChange
}: Readonly<{
  gradient: Gradient;
  onChange: (gradient: Gradient) => void;
}>) {
  const { locale, number, t } = useOptionalAdminI18n();
  const [selection, setSelection] = useState(0);
  const { stops } = gradient;
  const index = Math.min(stops.length - 1, selection);
  const stop = stops[index]!;
  function edit(patch: Partial<SectionGradientStop>) {
    onChange({
      ...gradient,
      stops: stops.map((item, i) => (i === index ? { ...item, ...patch } : item))
    });
  }
  function add() {
    const next = addStop(stops);
    if (!next) return;
    setSelection(next.index);
    onChange({ ...gradient, stops: next.stops });
  }
  function remove() {
    if (stops.length <= 2) return;
    setSelection(Math.max(0, index - 1));
    onChange({ ...gradient, stops: stops.filter((_, i) => index !== i) });
  }
  function reverse() {
    setSelection(stops.length - 1 - index);
    onChange({
      ...gradient,
      stops: stops
        .slice()
        .reverse()
        .map((item) => ({ ...item, position: 100 - item.position }))
    });
  }
  const css = sectionFillCss(gradient);
  return (
    <>
      <div className={fillStyles.gradient} style={{ background: css }} />
      {gradient.type === "linear" ? (
        <RangeInput
          label={t("background.angle")}
          max={360}
          unit="°"
          value={gradient.angle}
          onChange={(angle) => onChange({ ...gradient, angle })}
        />
      ) : (
        <>
          <RangeInput
            label={t("background.centerX")}
            value={gradient.x}
            onChange={(x) => onChange({ ...gradient, x })}
          />
          <RangeInput
            label={t("background.centerY")}
            value={gradient.y}
            onChange={(y) => onChange({ ...gradient, y })}
          />
        </>
      )}
      <div className={styles.heading}>
        <strong>{t("background.stops")}</strong>
        <IconAction label={t("background.reverse")} onClick={reverse}>
          <ArrowLeftRight aria-hidden size={15} />
        </IconAction>
        <IconAction
          label={t("background.removeStop")}
          onClick={remove}
          disabled={stops.length <= 2}
        >
          <Minus aria-hidden size={15} />
        </IconAction>
        <IconAction label={t("background.addStop")} onClick={add} disabled={stops.length >= 5}>
          <Plus aria-hidden size={15} />
        </IconAction>
      </div>
      <div className={fillStyles.stops} role="group" aria-label={t("background.stops")}>
        {stops.map((item, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={index === i}
            aria-label={
              t("background.stop", { number: number(i + 1) }) + " · " + number(item.position) + "%"
            }
            onClick={() => setSelection(i)}
          >
            <span style={{ backgroundColor: item.color }} />
            {number(item.position)}%
          </button>
        ))}
      </div>
      <ColorInput
        label={t("background.stop", { number: number(index + 1) })}
        color={stop.color}
        onChange={(color) => edit({ color })}
      >
        <div className={fillStyles.presets} role="group" aria-label={t("background.gradients")}>
          {sectionGradientPresets
            .filter((item) => item.fill.type === gradient.type)
            .map((item) => {
              const preview = sectionFillCss(item.fill);
              return (
                <button
                  type="button"
                  key={item.nameEn}
                  aria-pressed={css === preview}
                  onClick={() => {
                    setSelection(0);
                    onChange(item.fill);
                  }}
                >
                  <span style={{ background: preview }} />
                  {locale === "ar" ? item.nameAr : item.nameEn}
                </button>
              );
            })}
        </div>
      </ColorInput>
      <RangeInput
        label={t("background.position")}
        min={index === 0 ? 0 : stops[index - 1]!.position + 1}
        max={index === stops.length - 1 ? 100 : stops[index + 1]!.position - 1}
        value={stop.position}
        onChange={(position) => edit({ position })}
      />
    </>
  );
}
