"use client";

import { useId, useRef, useState } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { Field } from "../ui";
import styles from "./verification-code.module.css";

export function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩۰-۹]/gu, (c) => String(c.charCodeAt(0) & 15))
    .replace(/[^0-9]/gu, "")
    .slice(0, 6);
}

// One real control keeps OS autofill, clipboard, screen readers and native editing available.
export function VerificationCode({
  id,
  recovery = false,
  value,
  onChange
}: {
  id?: string;
  recovery?: boolean;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const { t } = useAdminI18n();
  const uid = useId();
  const inputId = id ?? uid;
  const ref = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState(false);
  const [local, setLocal] = useState("");
  const [caret, setCaret] = useState(0);
  const digits = value ?? local;
  function write(next: string) {
    setLocal(next);
    onChange?.(next);
    setCaret(next.length);
  }
  return (
    <Field htmlFor={inputId} label={t(backup ? "system.access.recovery" : "system.access.otp")}>
      <div dir="ltr" className={backup ? undefined : styles.control}>
        <input
          ref={ref}
          dir="ltr"
          id={inputId}
          name="code"
          required
          type="text"
          inputMode={backup ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={backup ? 20 : 6}
          pattern={backup ? "[a-fA-F0-9]{20}" : "[0-9]{6}"}
          value={digits}
          onChange={(e) => write(backup ? e.target.value.trim() : normalizeDigits(e.target.value))}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onClick={(e) => {
            if (backup || e.detail !== 1) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            const index = Math.max(
              0,
              Math.min(digits.length, Math.floor(((e.clientX - bounds.left) * 6) / bounds.width))
            );
            e.currentTarget.setSelectionRange(index, Math.min(index + 1, digits.length));
            setCaret(index);
          }}
          onPaste={(e) => {
            const raw = e.clipboardData.getData("text").trim();
            const pasted = backup ? raw : normalizeDigits(raw);
            if ((backup && /^[a-fA-F0-9]{20}$/.test(raw)) || (!backup && pasted.length === 6)) {
              e.preventDefault();
              write(pasted);
            }
          }}
        />
        {!backup &&
          Array.from({ length: 6 }, (_, index) => (
            <span key={index} aria-hidden="true" data-current={index === Math.min(5, caret)}>
              {digits[index] ?? ""}
            </span>
          ))}
      </div>
      {recovery && (
        <button
          type="button"
          className={styles.switcher}
          onClick={() => {
            setBackup(!backup);
            write("");
            ref.current?.focus();
          }}
        >
          {t(backup ? "system.access.useOtp" : "system.access.useRecovery")}
        </button>
      )}
    </Field>
  );
}
