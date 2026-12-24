import { useId, useState, type ReactNode } from "react";
import { GlobalTooltip } from "../../global-tooltip";
import { TextInput } from "../../ui";
import styles from "./background.module.css";

export function IconAction({
  label,
  disabled,
  children,
  onClick,
  action
}: Readonly<{
  action?: string;
  label: string;
  disabled?: boolean;
  children: ReactNode;
  onClick: () => void;
}>) {
  return (
    <GlobalTooltip content={label} disabled={disabled}>
      <button
        data-background-action={action}
        className="table-icon-action"
        aria-label={label}
        type="button"
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    </GlobalTooltip>
  );
}

export { ColorInput } from "./color-input";

export function RangeInput({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  unit = "%"
}: Readonly<{
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit?: string;
}>) {
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const emit = (text: string) => {
    if (text === "") return;
    const next = Number(text);
    if (Number.isInteger(next) && next >= min && next <= max) onChange(next);
  };
  const fixed = min === max;
  return (
    <div className={styles.range}>
      <label htmlFor={id}>{label}</label>
      <TextInput
        id={id}
        type="range"
        dir="ltr"
        min={min}
        max={max}
        value={value}
        step={1}
        aria-valuetext={String(value) + unit}
        disabled={fixed}
        onChange={(e) => emit(e.currentTarget.value)}
      />
      <span dir="ltr">
        <TextInput
          type="number"
          aria-label={label + " (" + unit + ")"}
          min={min}
          max={max}
          disabled={fixed}
          step={1}
          value={draft ?? value}
          onChange={(e) => {
            setDraft(e.currentTarget.value);
            emit(e.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          onBlur={() => setDraft(null)}
        />
        {unit}
      </span>
    </div>
  );
}
