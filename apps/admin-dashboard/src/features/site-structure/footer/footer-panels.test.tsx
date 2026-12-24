import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { FooterSection } from "../../../lib/types";
import { FooterPanels } from "./footer-panels";
import { switchFooterDestination } from "./footer-destination";
import { writeFooterPath } from "./footer-state";
import { footerIssue, saveFooterChanges, type FooterPanelKey } from "./main-footer-state";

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
  it("keeps hidden details and unrelated languages intact when saving a manual navigation item", async () => {
    const label = { ar: "عن الشركة", en: "About" };
    const item = { id: "about", label, navigationItemId: "nav-about" };
    const section = {
      ...main,
      contentEn: {
        version: 1,
        contactValues: [{ id: "phone", label, value: label }],
        companyProfile: { mediaId: "pdf", label },
        navigationGroups: [{ id: "group", title: label, items: [item] }]
      }
    };
    const html = render(section, "en", "navigationGroups");
    expect(html).not.toContain("Contact information");
    expect(html).not.toContain("Company profile");
    expect(html).toContain('aria-label="Navigation item"');
    expect(html).toContain("Manual");
    expect(html).toContain("Managed");
    const documents = { ar: section.contentAr, en: section.contentEn };
    const path = ["navigationGroups", 0, "items", 0] as const;
    const next = {
      ...switchFooterDestination(item, "url"),
      url: "https://example.com",
      openInNewTab: true
    };
    const { en } = writeFooterPath(documents, "en", path, next);
    const draft = { ...section, contentEn: en };
    expect(footerIssue([draft], [section])).toBeUndefined();
    const update = vi.fn(async () => ({ ...draft, version: 2 }));
    await saveFooterChanges([draft], [section], update);
    expect(update).toHaveBeenCalledWith(
      main.id,
      expect.objectContaining({
        expectedVersion: 1,
        contentAr: main.contentAr,
        contentEn: {
          ...section.contentEn,
          navigationGroups: [
            {
              id: "group",
              title: label,
              items: [{ id: item.id, label, url: "https://example.com", openInNewTab: true }]
            }
          ]
        }
      })
    );
    expect(switchFooterDestination(next, "navigationItemId")).toEqual({
      id: item.id,
      label,
      navigationItemId: ""
    });
  });
  it.each(["ar", "en"] as const)(
    "renders independent %s content and a fixed policies bar",
    (language) => {
      const detail = render(main, language, "overview");
      expect(detail).toContain(`id="footer-main-title-${language}"`);
      expect(detail).toContain(`id="footer-brandDescription-${language}"`);
      expect(detail).toContain(language === "ar" ? "وصف عربي" : "English description");
      expect(detail).not.toContain(language === "ar" ? "English description" : "وصف عربي");
      expect(detail.match(/aria-expanded="true"/g)).toHaveLength(1);
      expect(detail).not.toContain("JSON");
      const bar = render(policy, language, "links");
      expect(bar).toContain('data-history-item="links:');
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
