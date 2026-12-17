import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { FooterSection } from "../../../lib/types";
import { FooterPanels } from "./footer-panels";
import type { FooterPanelKey } from "./main-footer-state";

const main: FooterSection = {
  id: "main",
  version: 1,
  ordering: 0,
  visibleInAr: true,
  visibleInEn: true,
  contentAr: { version: 1, brandDescription: { ar: "وصف عربي", en: "Hidden" } },
  contentEn: { version: 1, brandDescription: { ar: "مخفي", en: "English description" } }
};
const policy: FooterSection = {
  ...main,
  id: "bar",
  ordering: 1,
  contentAr: { placement: "policy", links: [{ url: "/privacy", label: "سياسة الخصوصية" }] },
  contentEn: { placement: "policy", links: [{ url: "/privacy", label: "Privacy Policy" }] }
};

function render(
  section: FooterSection,
  language: "en" | "ar",
  panel: FooterPanelKey,
  readOnly = false
) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={language}>
      <FooterPanels
        section={section}
        baseline={section}
        context={{
          documents: { ar: section.contentAr, en: section.contentEn },
          language,
          onLanguageChange: vi.fn(),
          onChange: vi.fn(),
          navigation: [],
          links: [],
          canReadMedia: false
        }}
        showName={false}
        active={{ id: section.id, panel }}
        onOpen={vi.fn()}
        hasPolicyBar
        onChange={vi.fn()}
        readOnly={readOnly}
      />
    </AdminI18nTestProvider>
  );
}

describe("main footer tools", () => {
  it.each(["ar", "en"] as const)(
    "renders independent %s content and a fixed policies bar",
    (language) => {
      const detail = render(main, language, "overview");
      expect(detail).toContain(language === "ar" ? "وصف عربي" : "English description");
      expect(detail).not.toContain(language === "ar" ? "English description" : "وصف عربي");
      expect(detail.match(/aria-expanded="true"/g)).toHaveLength(1);
      expect(detail).not.toContain("JSON");
      const bar = render(policy, language, "links");
      expect(bar).toContain(language === "ar" ? "شريط السياسات" : "Policies bar");
      expect(bar).toContain(language === "ar" ? "سياسة الخصوصية" : "Privacy Policy");
      expect(bar).not.toContain(language === "ar" ? "Privacy Policy" : "سياسة الخصوصية");
      expect(bar).not.toContain('value="navigation" selected');
      expect(bar).not.toContain('value="policy"');
    }
  );
  it("edits the effective localized label and only offers a new tab for external URLs", () => {
    const external = render(
      {
        ...policy,
        contentEn: {
          placement: "policy",
          links: [
            {
              label: "Default",
              labelEn: "Updated",
              href: "https://example.com/terms",
              openInNewTab: true
            }
          ]
        }
      },
      "en",
      "links"
    );
    expect(external).toContain('value="Updated"');
    expect(external).not.toContain('value="Default"');
    expect(external).toContain('value="https://example.com/terms"');
    expect(external).toContain("Open external link in a new tab");
    expect(render(policy, "en", "links")).not.toContain("Open external link in a new tab");
  });
  it("disables inputs for read-only roles while keeping panel toggles available", () => {
    const result = render(main, "en", "overview", true);
    expect(result).toMatch(/<fieldset[^>]*disabled/);
    expect(result).toMatch(/<button aria-expanded="true"[^>]*type="button"/);
    expect(result).not.toMatch(/Add footer section|Delete footer|<form/);
  });
});
