"use client";

import {
  parseManagedRotatingText,
  TASKEDIN_ROTATION_STEP_MS
} from "@taskedin/shared-types-validation";
import { useState, useEffect } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { AdminDialog } from "./admin-dialog";
import { GlobalTooltip } from "./global-tooltip";

function Sample({
  initial,
  highlight,
  rotate
}: {
  initial: string;
  highlight: boolean;
  rotate: boolean;
}) {
  const { t } = useOptionalAdminI18n();
  const [value, setValue] = useState(initial);
  const [step, setStep] = useState(0);
  const parsed = parseManagedRotatingText(value);
  const playing = rotate && parsed.hasRotation;
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setStep((n) => n + 1), TASKEDIN_ROTATION_STEP_MS);
    return () => window.clearInterval(id);
  }, [playing]);
  return (
    <div className="stack field-help-example">
      <label className="field">
        {t("common.help.sample")}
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
      </label>
      <strong>{t("common.help.preview")}</strong>
      <div dir="auto" className="field-help-preview">
        {parsed.segments.map((segment, index) => (
          <span key={index} data-highlighted={(highlight && segment.highlighted) || undefined}>
            {segment.kind === "static"
              ? segment.text
              : segment.options[step % segment.options.length]}
          </span>
        ))}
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
            setValue(initial);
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
  const [example, setExample] = useState<string>();
  const highlight = hint.includes("<highlight>");
  const rotate = /\[[^\]]*\/[^\]]*\]/u.test(hint);
  if (!rotate && !highlight)
    return (
      <GlobalTooltip content={hint}>
        <span
          role="img"
          tabIndex={0}
          className="field-help"
          aria-label={t("common.forms.help", { label, hint })}
        >
          <span aria-hidden="true" className="field-help__trigger">
            ?
          </span>
        </span>
      </GlobalTooltip>
    );
  return (
    <>
      <GlobalTooltip content={hint}>
        <button
          className="field-help"
          aria-haspopup="dialog"
          aria-label={t("common.forms.help", { label, hint })}
          type="button"
          onClick={() => {
            const sample = t("common.help.sampleText");
            setExample(
              highlight ? sample.replace("[", "<highlight>[").replace("]", "]</highlight>") : sample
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
          <Sample initial={example} rotate={rotate} highlight={highlight} />
        </AdminDialog>
      ) : null}
    </>
  );
}
