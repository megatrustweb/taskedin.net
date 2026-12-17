import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

import { AdminRouteLoadingSkeleton } from "./loading";

describe("AdminRouteLoadingSkeleton", () => {
  it("renders the destination-specific protected-route skeleton", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminRouteLoadingSkeleton href="/pages/new" />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('data-skeleton-variant="page-form"');
    expect(markup).toContain('aria-label="Loading Page form"');
  });

  it("renders a neutral protected-route fallback for unsupported paths", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminRouteLoadingSkeleton href="/settings/site" />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('data-skeleton-variant="workspace"');
    expect(markup).toContain('aria-label="Loading Admin workspace"');
  });

  it("uses an Arabic route loading announcement", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminRouteLoadingSkeleton href="/pages/new" />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="جارٍ تحميل نموذج الصفحة"');
  });
});
