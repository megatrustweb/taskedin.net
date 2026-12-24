import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CmsDestinationOptions } from "../cta/use-cms-destination-options";
import { HeaderActionsEditor } from "./header-actions-editor";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

const actions = [
  {
    emphasis: "secondary" as const,
    externalLinkKey: "login",
    id: "header-login",
    label: { ar: "تسجيل", en: "Login" },
    visibility: { ar: true, en: false }
  },
  {
    emphasis: "primary" as const,
    id: "header-free-trial",
    label: { ar: "تجربة مجانية", en: "Free Trial" },
    pageId: "pricing-page",
    visibility: { ar: true, en: true }
  }
];

const options: CmsDestinationOptions = {
  externalLinks: [
    {
      id: "login-link",
      key: "login",
      labelAr: "تسجيل",
      labelEn: "Login",
      status: "ACTIVE" as const,
      type: "OTHER" as const
    }
  ],
  pages: [
    {
      id: "pricing-page",
      status: "PUBLISHED" as const,
      purpose: "PRICING",
      titleAr: "الأسعار",
      titleEn: "Pricing"
    }
  ]
};

describe("HeaderActionsEditor", () => {
  it("renders stable ordered action controls without collapsing bilingual labels", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <HeaderActionsEditor actions={actions} onChange={vi.fn()} options={options} />
      </AdminI18nTestProvider>
    );

    expect(markup.indexOf("Login")).toBeLessThan(markup.indexOf("Free Trial"));
    expect(markup).toContain('value="Login"');
    expect(markup).toContain('value="Free Trial"');
    expect(markup).not.toContain('value="تسجيل"');
    expect(markup).not.toContain('value="تجربة مجانية"');
    expect(markup).toContain("Pricing / الأسعار — Published — Pricing");
    expect(markup).toContain("Login / تسجيل — login — Active");
  });

  it("exposes emphasis, locale visibility, reorder, delete, add, and normalized destinations", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <HeaderActionsEditor actions={actions} onChange={vi.fn()} options={options} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="Action 1 emphasis"');
    expect(markup).toContain('aria-label="Action 1 visible in Arabic"');
    expect(markup).toContain('aria-label="Action 1 visible in English"');
    expect(markup).toContain('aria-label="Move Action 1 up"');
    expect(markup).toContain('aria-label="Move Action 1 down"');
    expect(markup).toContain('aria-label="Delete Action 1"');
    expect(markup).toContain("Add header action");
    expect(markup).toContain('aria-label="Button style"');
    expect(markup).toContain('aria-label="Drag to reorder Action 1"');
    expect(markup).toContain('aria-label="Expand or collapse Action 2"');
    expect(markup).toContain('data-style="headerOutline"');
    expect(markup).toContain('data-style="headerPrimary"');
    expect(markup).toContain('data-destination-state="external"');
    expect(markup).toContain('data-destination-state="page"');
  });

  it("renders professional Arabic controls without changing either authored label", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <HeaderActionsEditor actions={actions} onChange={vi.fn()} options={options} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("إجراءات ترويسة الموقع");
    expect(markup).toContain("إضافة إجراء");
    expect(markup).toContain('value="Login"');
    expect(markup).toContain('value="Free Trial"');
  });
});
