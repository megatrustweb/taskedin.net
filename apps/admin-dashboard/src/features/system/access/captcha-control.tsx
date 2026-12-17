"use client";
import { useId } from "react";
import { styles, useAccess } from "./shared";

type CaptchaControlProps = {
  required: boolean;
  mandated: boolean;
  configured: boolean;
  disabled: boolean;
  onChange: (required: boolean) => void;
};
export function CaptchaControl({
  required,
  mandated,
  configured,
  disabled,
  onChange
}: Readonly<CaptchaControlProps>) {
  const { label } = useAccess();
  const explanation = useId();
  // Allow recovery if the operator removes keys while an optional rule is on.
  const unavailable = !configured && (required || mandated);
  const reason = unavailable
    ? "captchaLost"
    : mandated
      ? "captchaMandated"
      : !configured
        ? "captchaSetup"
        : "captchaScope";
  return (
    <section className={styles.tight}>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={mandated || required}
          disabled={disabled || mandated || (!configured && !required)}
          aria-describedby={explanation}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label("captchaControl")}
      </label>
      <small
        id={explanation}
        role={unavailable ? "alert" : undefined}
        className={unavailable ? "notice" : "muted"}
      >
        {label(reason)}
      </small>
    </section>
  );
}
