import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { createEmptyPopupForm } from "./popup-editor-state";
import { PopupTargetPages } from "./popup-target-pages";

describe("PopupTargetPages", () => {
  it("orders bilingual page identity by Admin locale and localizes status", () => {
    const value = { ...createEmptyPopupForm(), targetMode: "SELECTED_PAGES" as const };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupTargetPages
          onChange={vi.fn()}
          pages={[
            {
              id: "page-1",
              purpose: "STANDARD",
              status: "PUBLISHED",
              titleAr: "الأسعار",
              titleEn: "Pricing"
            }
          ]}
          value={value}
        />
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf("الأسعار")).toBeLessThan(markup.indexOf("Pricing"));
    expect(markup).toContain('<span dir="rtl" lang="ar">الأسعار</span>');
    expect(markup).toContain('<span dir="ltr">Pricing</span>');
    expect(markup).toContain("منشورة");
  });
});
