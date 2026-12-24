import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../components/media/media-picker", () => ({
  MediaPicker: ({ controls }: { controls: ReactNode }) => (
    <div data-media-control="">{controls}</div>
  )
}));

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { PopupBenefitsEditor } from "./popup-benefits-editor";
import { addPopupBenefit, createEmptyPopupForm } from "./popup-editor-state";

describe("PopupBenefitsEditor", () => {
  it("renders one synchronized bilingual row with ordering and removal controls", () => {
    const value = addPopupBenefit(createEmptyPopupForm(), "stable-benefit");
    value.benefits[0] = { id: "stable-benefit", ar: "ميزة", en: "Benefit" };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PopupBenefitsEditor onChange={vi.fn()} value={value} />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("Benefit 1");
    expect(markup).toContain("Benefit");
    expect(markup).toContain("Move up");
    expect(markup).toContain("Move down");
    expect(markup).toContain("Remove");
  });

  it("localizes benefit numbering and controls in Arabic", () => {
    const value = addPopupBenefit(createEmptyPopupForm(), "stable-benefit");
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PopupBenefitsEditor onChange={vi.fn()} value={value} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("المزايا");
    expect(markup).toContain("الميزة ١");
    expect(markup).toContain("تحريك لأعلى");
    expect(markup).toContain("تحريك لأسفل");
    expect(markup).toContain("إزالة");
  });
});
