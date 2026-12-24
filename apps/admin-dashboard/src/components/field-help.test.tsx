import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../i18n/test-utils";
import { FieldHelp } from "./field-help";

describe("field help semantics", () => {
  it.each(["ar", "en"] as const)("names the focusable hint icon in %s", (locale) => {
    const hint = locale === "ar" ? "أدخل اسم الفريق" : "Enter the team name";
    const label = locale === "ar" ? "الفريق" : "Team";
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale={locale}>
        <FieldHelp label={label} hint={hint} />
      </AdminI18nTestProvider>
    );
    expect(html).toContain('role="img"');
    expect(html).toMatch(/tabindex="0"/i);
    expect(html).toContain(label + ": " + hint);
    expect(html).not.toContain("<button");
  });

  it("keeps interactive examples on a dialog button", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <FieldHelp label="Heading" hint="Rotate [today / tomorrow]" />
      </AdminI18nTestProvider>
    );
    expect(html).toContain("<button");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('role="img"');
  });
});
