import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

import { AdminNotFoundContent } from "./not-found";

describe("AdminNotFound", () => {
  it("renders a focused 404 state with only Dashboard when no previous page exists", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminNotFoundContent previousHref={null} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-labelledby="admin-not-found-title"');
    expect(markup).toContain("404 Error");
    expect(markup).toContain("Page Not Found");
    expect(markup).toContain('href="/dashboard"');
    expect(markup).not.toContain("Previous page");
    expect(markup).not.toContain("All Pages");
    expect(markup).not.toContain("Navigation error");
  });

  it("offers the tracked previous Admin page when one exists", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminNotFoundContent previousHref="/pages?status=draft" />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('href="/pages?status=draft"');
    expect(markup).toContain("Previous page");
  });

  it("renders the recovery state in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminNotFoundContent previousHref="/pages" />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("الصفحة غير موجودة");
    expect(markup).toContain("الصفحة السابقة");
    expect(markup).toContain("لوحة التحكم");
  });
});
