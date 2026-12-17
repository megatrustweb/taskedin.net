import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CountryFlag, flagPair } from "./country-flag";
import { CountryPicker } from "./country-picker";

describe("shared country picker", () => {
  it.each(["ar", "en"] as const)(
    "serves the provided %s options once as a native Contact fallback",
    (language) => {
      const placeholder = language === "ar" ? "اختر الدولة" : "Choose a country";
      const html = renderToStaticMarkup(
        <CountryPicker
          id="native-country"
          language={language}
          countries={[{ code: "EG", label: language === "ar" ? "مصر" : "Egypt" }]}
          placeholder={placeholder}
          label="Country"
          requiredLabel="Required"
          disabled
          onChoose={() => undefined}
          error="Required"
        />
      );
      expect(html).toContain('<label for="native-country">');
      expect(html).toContain("<select");
      expect(html).toContain('name="country" required=""');
      expect(html).toContain('disabled=""');
      expect(html).toContain('aria-describedby="native-country-error"');
      expect(html).toContain(placeholder);
      expect(html).toContain('value="EG"');
      expect(html.match(/<option /g)).toHaveLength(2);
      expect(html.match(/name="country"/g)).toHaveLength(1);
      expect(html).not.toContain('role="combobox"');
    }
  );
  it.each([
    ["EG", "🇪🇬"],
    ["US", "🇺🇸"],
    ["SA", "🇸🇦"]
  ] as const)(
    "creates the %s flag and keeps a readable fallback without emoji support",
    (code, flag) => {
      expect(flagPair(code)).toBe(flag);
      const fallback = renderToStaticMarkup(<CountryFlag code={code} />);
      expect(fallback).toContain("data-flag-fallback");
      expect(fallback).toContain(`>${code}</span>`);
    }
  );

  it.each(["ar", "en"] as const)(
    "submits only the hidden ISO field and labels the %s search input",
    (language) => {
      const label = language === "ar" ? "الدولة" : "Country";
      const markup = renderToStaticMarkup(
        <CountryPicker
          id="country-test"
          language={language}
          label={label}
          requiredLabel={language === "ar" ? "مطلوب" : "Required"}
          error="selection required"
          disabled={false}
          onChoose={() => undefined}
        />
      );
      expect(markup).toContain(`<label for="country-test">${label}`);
      expect(markup).toContain(language === "ar" ? "ابحث عن دولة" : "Search countries");
      expect(markup).toContain('role="combobox"');
      expect(markup).toContain('aria-expanded="false"');
      expect(markup).toContain('aria-invalid="true"');
      expect(markup).toContain('aria-describedby="country-test-error"');
      expect(markup.match(/name="country"/g)).toHaveLength(1);
      expect(markup).toMatch(/<input type="hidden"[^>]*name="country"[^>]*value=""/);
      expect(markup).not.toContain('role="option"');
    }
  );
});
