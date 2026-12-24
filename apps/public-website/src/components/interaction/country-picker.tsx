"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent
} from "react";

import { countryOptions, type CountryOption } from "../../lib/countries";
import type { SupportedLanguage } from "../../lib/types";
import { CountryFlag, useCountryFlags } from "./country-flag";
import {
  countryMatches,
  exactCountryMatch,
  indexCountries,
  nextCountryIndex
} from "./country-search";
import { useCountryMenu } from "./use-country-menu";
import styles from "./country-picker.module.css";

interface CountryPickerProps {
  id: string;
  language: SupportedLanguage;
  disabled: boolean;
  label: string;
  requiredLabel: string;
  countries?: readonly CountryOption[];
  placeholder?: string;
  error?: string;
  onChoose: () => void;
}

const Flag = memo(function Flag({
  code,
  mode
}: Readonly<Pick<CountryOption, "code"> & { mode: ReturnType<typeof useCountryFlags> }>) {
  return (
    <span className={styles.countryFlag} aria-hidden="true">
      <CountryFlag code={code} mode={mode} />
    </span>
  );
});

export function CountryPicker({
  id,
  language,
  disabled,
  label,
  requiredLabel,
  countries,
  placeholder,
  error,
  onChoose
}: Readonly<CountryPickerProps>) {
  // Contact passes its localized ISO list for the native SSR fallback. The
  // on-demand quote dialog has no server field and can open directly in search mode.
  const options = useMemo(() => countries ?? countryOptions(language), [countries, language]);
  const nativeOptions = useMemo(
    () =>
      countries?.map(({ code, label }) => (
        <option value={code} key={code}>
          {label}
        </option>
      )),
    [countries]
  );
  const native = useRef<HTMLSelectElement>(null);
  const [interactive, setInteractive] = useState(!countries);
  const [selectedCode, setSelectedCode] = useState("");
  const selected = options.find((option) => option.code === selectedCode);
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const flagMode = useCountryFlags(open || Boolean(selected));
  const [activeIndex, setActiveIndex] = useState(-1);
  const index = useMemo(
    () => (open ? indexCountries(options, language) : []),
    [open, options, language]
  );
  const matches = useMemo(() => countryMatches(index, query ?? ""), [index, query]);
  const active = open ? matches[activeIndex] : undefined;
  const { input, panel } = useCountryMenu(open, active?.code);
  const value = query === null ? (selected?.code ?? "") : "";
  const listId = id + "-options";
  const ar = language === "ar";

  function close() {
    setOpen(false);
    setQuery(null);
    setActiveIndex(-1);
  }

  useLayoutEffect(() => {
    if (native.current) {
      // Preserve an autofill or user choice made before hydration.
      setSelectedCode(native.current.value);
      setInteractive(true);
    }
  }, []);

  useEffect(() => {
    const form = (native.current ?? input.current)?.form;
    function reset() {
      setSelectedCode("");
      close();
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [input]);

  function choose(country: CountryOption) {
    setSelectedCode(country.code);
    onChoose();
    close();
  }

  function show() {
    if (open || disabled) return;
    setActiveIndex(selected ? options.indexOf(selected) : -1);
    setOpen(true);
    input.current?.select();
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = event.key;
    if (key === "Escape" && open) {
      // Keep the first Escape local to the popup inside the native quote dialog.
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (key === "Enter" && open) {
      event.preventDefault();
      if (active) choose(active);
    } else if (
      key === "ArrowDown" ||
      key === "ArrowUp" ||
      (open && !query && (key === "Home" || key === "End"))
    ) {
      event.preventDefault();
      setOpen(true);
      const current = !open && selected ? options.indexOf(selected) : activeIndex;
      setActiveIndex(nextCountryIndex(current, key, open ? matches.length : options.length));
    }
  }

  return (
    <div className={countries ? `contact-form__field ${styles.contact}` : "contact-form__field"}>
      <span>
        <label htmlFor={id}>
          {label}{" "}
          <span aria-label={requiredLabel} className="contact-form__required">
            *
          </span>
        </label>
      </span>
      {countries ? (
        <select
          ref={native}
          hidden={interactive}
          id={interactive ? undefined : id}
          name="country"
          required
          autoComplete="country"
          aria-describedby={error ? id + "-error" : undefined}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          value={value}
          onChange={(event) => {
            const country = countries.find(({ code }) => code === event.currentTarget.value);
            if (country) choose(country);
            else setSelectedCode("");
          }}
        >
          <option disabled value="">
            {placeholder}
          </option>
          {nativeOptions}
        </select>
      ) : (
        <input type="hidden" name="country" disabled={disabled} value={value} />
      )}
      {interactive ? (
        <div className={styles.countryPicker}>
          <span className={styles.countryLeading} aria-hidden="true">
            {selected && !open ? (
              <Flag code={selected.code} mode={flagMode} />
            ) : (
              <Search size={17} />
            )}
          </span>
          <input
            ref={input}
            id={id}
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            aria-controls={open ? listId : undefined}
            aria-activedescendant={active ? listId + "-" + active.code : undefined}
            aria-describedby={error ? id + "-error" : undefined}
            aria-invalid={Boolean(error)}
            dir={query ? "auto" : ar ? "rtl" : "ltr"}
            placeholder={
              !open && placeholder ? placeholder : ar ? "ابحث عن دولة" : "Search countries"
            }
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            required
            disabled={disabled}
            value={query ?? (open ? "" : (selected?.label ?? ""))}
            onFocus={(event) => event.currentTarget.select()}
            onClick={show}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setActiveIndex(0);
              setOpen(true);
            }}
            onKeyDown={handleKeys}
            onBlur={() => {
              if (query !== null) {
                const exact = exactCountryMatch(matches, query);
                if (exact) return choose(exact);
                setSelectedCode("");
              }
              close();
            }}
          />
          <button
            className={styles.countryToggle}
            type="button"
            aria-label={ar ? "قائمة الدول" : "Country list"}
            aria-expanded={open}
            disabled={disabled}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              input.current?.focus();
              if (open) close();
              else show();
            }}
          >
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          {open ? (
            <div
              className={styles.countryPanel}
              ref={panel}
              onMouseDown={(event) => event.preventDefault()}
            >
              <ul id={listId} role="listbox" aria-label={label}>
                {matches.map((country, i) => (
                  <li
                    role="option"
                    id={listId + "-" + country.code}
                    key={country.code}
                    data-country={country.code}
                    data-active={i === activeIndex || undefined}
                    aria-selected={country.code === selected?.code}
                    onClick={() => choose(country)}
                  >
                    <Flag code={country.code} mode={flagMode} />
                    <span>{country.label}</span>
                    {country.code === selected?.code ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <bdi dir="ltr" aria-hidden="true">
                        {country.code}
                      </bdi>
                    )}
                  </li>
                ))}
              </ul>
              {!matches.length ? (
                <div className={styles.countryEmpty} role="status">
                  {ar ? "لا توجد دولة مطابقة" : "No matching countries"}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <span className="contact-form__field-error" id={id + "-error"}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
