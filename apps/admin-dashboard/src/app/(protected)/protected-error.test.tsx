import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

import ProtectedError from "./error";

describe("ProtectedError", () => {
  it("offers safe recovery without exposing runtime error details", () => {
    const error = Object.assign(new Error("private backend detail"), {
      digest: "private-digest"
    });
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ProtectedError error={error} reset={() => undefined} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("We couldn’t load this Admin page");
    expect(markup).toContain("Try again");
    expect(markup).toContain('href="/dashboard"');
    expect(markup).not.toContain("private backend detail");
    expect(markup).not.toContain("private-digest");
  });

  it("renders safe Arabic recovery copy", () => {
    const error = new Error("private backend detail");
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ProtectedError error={error} reset={() => undefined} />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("تعذّر تحميل صفحة الإدارة");
    expect(markup).toContain("إعادة المحاولة");
    expect(markup).not.toContain("private backend detail");
  });
});
