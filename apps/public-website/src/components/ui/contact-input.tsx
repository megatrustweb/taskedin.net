import type { ServiceRequestFormLabels } from "@taskedin/shared-types-validation";
import { Building2, Mail, MapPin, Phone, UserRound, type LucideIcon } from "lucide-react";
import type { CountryOption } from "../../lib/countries";
import type { SupportedLanguage } from "../../lib/types";
import { CountryPicker } from "../interaction/country-picker";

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

// Keep standard field entry within the public service-request limits.
const maxLengths = { fullName: 160, companyName: 160, email: 220, phone: 80, city: 100 };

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
          minLength={name === "fullName" ? 2 : undefined}
          maxLength={maxLengths[name]}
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

export function ContactIdentityFields({
  idPrefix,
  labels,
  language,
  countries,
  controlsDisabled,
  fieldErrors,
  onChooseCountry
}: Readonly<{
  idPrefix: string;
  labels: ServiceRequestFormLabels;
  language: SupportedLanguage;
  countries: CountryOption[];
  controlsDisabled: boolean;
  fieldErrors: Partial<Record<"fullName" | "email" | "country", string>>;
  onChooseCountry: () => void;
}>) {
  return (
    <div className="contact-form__grid">
      <ContactInput
        idPrefix={idPrefix}
        name="fullName"
        icon={UserRound}
        autoComplete="name"
        disabled={controlsDisabled}
        label={labels.fullName}
        placeholder={labels.fullNamePlaceholder}
        requiredLabel={labels.required}
        error={fieldErrors.fullName}
      />
      <ContactInput
        idPrefix={idPrefix}
        name="companyName"
        icon={Building2}
        autoComplete="organization"
        disabled={controlsDisabled}
        label={labels.companyName}
        placeholder={labels.companyNamePlaceholder}
      />
      <ContactInput
        idPrefix={idPrefix}
        name="email"
        icon={Mail}
        autoComplete="email"
        type="email"
        disabled={controlsDisabled}
        label={labels.email}
        placeholder={labels.emailPlaceholder}
        requiredLabel={labels.required}
        error={fieldErrors.email}
      />
      <ContactInput
        idPrefix={idPrefix}
        name="phone"
        icon={Phone}
        autoComplete="tel"
        type="tel"
        disabled={controlsDisabled}
        label={labels.phone}
        placeholder={labels.phonePlaceholder}
      />
      <CountryPicker
        id={`${idPrefix}-country`}
        language={language}
        countries={countries}
        disabled={controlsDisabled}
        label={labels.country}
        requiredLabel={labels.required}
        error={fieldErrors.country}
        placeholder={labels.countryPlaceholder}
        onChoose={onChooseCountry}
      />
      <ContactInput
        idPrefix={idPrefix}
        name="city"
        icon={MapPin}
        autoComplete="address-level2"
        disabled={controlsDisabled}
        label={labels.city}
        placeholder={labels.cityPlaceholder}
      />
    </div>
  );
}
