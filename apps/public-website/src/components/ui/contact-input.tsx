import type { LucideIcon } from "lucide-react";

interface ContactInputProps {
  idPrefix: string;
  name: "fullName" | "companyName" | "email" | "phone" | "city";
  icon: LucideIcon;
  autoComplete: "name" | "organization" | "email" | "tel" | "address-level2";
  disabled: boolean;
  label: string;
  placeholder: string;
  type?: "email" | "tel";
  requiredLabel?: string;
  error?: string;
}

export function ContactInput({
  idPrefix,
  name,
  icon: Icon,
  autoComplete,
  disabled,
  label,
  placeholder,
  type,
  requiredLabel,
  error
}: Readonly<ContactInputProps>) {
  const id = `${idPrefix}-${name}`;
  return (
    <label className="contact-form__field" htmlFor={id}>
      <span>
        {label}
        {requiredLabel && (
          <>
            {" "}
            <span aria-label={requiredLabel} className="contact-form__required">
              *
            </span>
          </>
        )}
      </span>
      <span className="contact-form__control">
        <Icon size={18} strokeWidth={1.8} aria-hidden />
        <input
          id={id}
          name={name}
          autoComplete={autoComplete}
          type={type}
          inputMode={type}
          disabled={disabled}
          dir={type === "tel" ? "ltr" : "auto"}
          placeholder={placeholder}
          required={name === "fullName" || name === "email"}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + "-error" : undefined}
        />
      </span>
      {error && (
        <span className="contact-form__field-error" id={id + "-error"}>
          {error}
        </span>
      )}
    </label>
  );
}
