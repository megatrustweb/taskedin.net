import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { FooterSection, NavigationItem } from "../../lib/types";
import { FooterForm } from "./footer/footer-form";
import { NavigationForm } from "./navigation-form";
import type { useStructureData } from "./use-structure-data";

vi.mock("../../lib/auth-context", () => ({
  useAuth: () => ({ api: {}, staff: { permissions: ["navigation.read", "navigation.write"] } })
}));
const data = {
  navigation: [],
  footer: [],
  links: [],
  options: { pages: [], externalLinks: [] },
  isLoading: false,
  error: null,
  reload: vi.fn(),
  setData: vi.fn()
} as ReturnType<typeof useStructureData>;
const footer: FooterSection = {
  id: "footer",
  version: 3,
  titleAr: "قسم عربي",
  titleEn: "English section",
  ordering: 0,
  visibleInAr: true,
  visibleInEn: false,
  contentAr: {
    placement: "policy",
    links: [{ label: "سياسة عربية مستقلة", url: "/privacy-policy" }]
  },
  contentEn: {
    placement: "policy",
    links: [{ label: "Independent English policy", url: "/en/privacy-policy" }]
  }
};

describe("shared site structure authoring surfaces", () => {
  it.each([
    ["externalLinkKey", "retained-trial"],
    ["navigationItemId", "retained-navigation"]
  ])("preserves a selected legacy %s when its options are unavailable", (field, key) => {
    const retained = {
      ...footer,
      contentEn: { links: [{ label: "Retained destination", [field]: key }] }
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <FooterForm
          initial={retained}
          language="en"
          data={data}
          canWrite
          onSaved={vi.fn()}
          onReload={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    const label = field === "navigationItemId" ? "Navigation item" : "Managed external link";
    const trigger = markup.match(
      new RegExp(`<button[^>]*aria-label="${label}"[^>]*>.*?</button>`)
    )?.[0];
    expect(trigger).toContain('aria-haspopup="listbox"');
    expect(trigger).toContain(`data-value="${key}"`);
    expect(trigger).toContain(`<bdi>${key}</bdi>`);
    expect(trigger).toContain("<em>Hidden</em>");
  });
  it.each(["ar", "en"] as const)(
    "renders a non-JSON legacy editor for %s with only the selected content language",
    (locale) => {
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <FooterForm
            initial={footer}
            language={locale}
            data={data}
            canWrite
            onSaved={vi.fn()}
            onReload={vi.fn()}
          />
        </AdminI18nTestProvider>
      );
      expect(markup).toContain(
        locale === "ar" ? "سياسة عربية مستقلة" : "Independent English policy"
      );
      expect(markup).not.toContain(
        locale === "ar" ? "Independent English policy" : "سياسة عربية مستقلة"
      );
      expect(markup).not.toContain("JSON");
      expect(markup).toContain('class="admin-page-heading"');
      expect(markup).toContain("<form");
    }
  );
  it("protects unsupported retained content while leaving its metadata editable", () => {
    const retained = {
      ...footer,
      contentEn: { html: "<p>Kept original</p>", retainedExtension: true }
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <FooterForm
          initial={retained}
          language="en"
          data={data}
          canWrite
          onSaved={vi.fn()}
          onReload={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("This retained format is protected");
    expect(markup).toContain('value="English section"');
    expect(markup).not.toContain("Kept original");
    expect(markup).not.toContain("JSON");
  });
  it("keeps save actions absent for a read-only navigation viewer", () => {
    const navigation: NavigationItem = {
      id: "nav",
      version: 1,
      labelAr: "عنصر",
      labelEn: "Item",
      ordering: 0,
      visibleInAr: true,
      visibleInEn: true,
      url: "/"
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <NavigationForm
          initial={navigation}
          language="en"
          data={data}
          canWrite={false}
          onSaved={vi.fn()}
          onReload={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("read-only access");
    expect(markup).toContain('<fieldset disabled=""');
    expect(markup).not.toContain('type="submit"');
    expect(markup).toContain("Switch Content language to Arabic");
  });
});
