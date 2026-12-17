"use client";

import {
  parseManagedRotatingText,
  TASKEDIN_ROTATION_STEP_MS
} from "@taskedin/shared-types-validation";
import { useState, useEffect } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { AdminDialog } from "./admin-dialog";
import { GlobalTooltip } from "./global-tooltip";

type Example = {
  initial: string;
  type: "text" | "date" | "datetime-local" | "select";
  options?: string[];
};
function exampleFor(field: Element | null, fallback: string): Example {
  const select = field?.querySelector("select");
  if (select)
    return {
      initial: select.selectedOptions[0]?.text || fallback,
      type: "select",
      options: Array.from(select.options, (option) => option.text)
    };
  const control = field?.querySelector<HTMLTextAreaElement | HTMLInputElement>(
    "textarea,input[type=text],input[type=date],input[type=datetime-local],input:not([type])"
  );
  if (control?.type === "date" || control?.type === "datetime-local")
    return { initial: control.value, type: control.type };
  return {
    type: "text",
    initial: control?.value.slice(0, 1000) || control?.placeholder || fallback
  };
}
function samplePreview(type: Example["type"], value: string, locale: string) {
  if ((type === "date" || type === "datetime-local") && !Number.isFinite(Date.parse(value)))
    return "—";
  if (type === "date" && value)
    return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
      new Date(value)
    );
  if (type === "datetime-local" && value) return new Date(value).toISOString();
  return value || "—";
}

function Sample({
  sample,
  managed,
  highlight
}: {
  sample: Example;
  managed: boolean;
  highlight: boolean;
}) {
  const { t, locale } = useOptionalAdminI18n();
  const [value, setValue] = useState(sample.initial);
  const [step, setStep] = useState(0);
  const parsed = parseManagedRotatingText(value);
  const playing = managed && parsed.hasRotation;
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setStep((n) => n + 1), TASKEDIN_ROTATION_STEP_MS);
    return () => window.clearInterval(id);
  }, [playing]);
  return (
    <div className="stack field-help-example">
      <label className="field">
        {t("common.help.sample")}
        {sample.type === "select" ? (
          <select value={value} onChange={(e) => setValue(e.target.value)}>
            {sample.options?.map((text, i) => (
              <option key={i}>{text}</option>
            ))}
          </select>
        ) : sample.type !== "text" ? (
          <input type={sample.type} value={value} onChange={(e) => setValue(e.target.value)} />
        ) : (
          <textarea
            dir="auto"
            rows={3}
            value={value}
            maxLength={1000}
            onChange={(event) => {
              setValue(event.target.value);
              setStep(0);
            }}
          />
        )}
      </label>
      <strong>{t("common.help.preview")}</strong>
      <div dir="auto" className="field-help-preview">
        {managed
          ? parsed.segments.map((segment, index) => (
              <span data-highlighted={(highlight && segment.highlighted) || undefined} key={index}>
                {segment.kind === "static"
                  ? segment.text
                  : segment.options[step % segment.options.length]}
              </span>
            ))
          : samplePreview(sample.type, value, locale)}
      </div>
      <div className="row">
        {playing ? (
          <button type="button" className="button secondary" onClick={() => setStep((n) => n + 1)}>
            {t("common.help.step")}
          </button>
        ) : null}
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setStep(0);
            setValue(sample.initial);
          }}
        >
          {t("common.help.reset")}
        </button>
      </div>
    </div>
  );
}

export function FieldHelp({ label, hint }: { label: string; hint: string }) {
  const { t } = useOptionalAdminI18n();
  const [example, setExample] = useState<Example>();
  const highlight = hint.includes("<highlight>");
  const managed = highlight || /\[[^\]]*\/[^\]]*\]/u.test(hint);
  return (
    <>
      <GlobalTooltip content={hint}>
        <button
          className="field-help"
          aria-haspopup="dialog"
          aria-label={t("common.forms.help", { label, hint })}
          type="button"
          onClick={(event) => {
            const field = event.currentTarget.closest(".field");
            const sample = t("common.help.sampleText");
            setExample(
              managed
                ? {
                    type: "text",
                    initial: highlight
                      ? sample.replace("[", "<highlight>[").replace("]", "]</highlight>")
                      : sample
                  }
                : exampleFor(field, label)
            );
          }}
        >
          <span aria-hidden="true" className="field-help__trigger">
            ?
          </span>
        </button>
      </GlobalTooltip>
      {example !== undefined ? (
        <AdminDialog open title={label} description={hint} onClose={() => setExample(undefined)}>
          <Sample sample={example} managed={managed} highlight={highlight} />
        </AdminDialog>
      ) : null}
    </>
  );
}
