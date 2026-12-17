import { existsSync, readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { SectionEditorSubject } from "./types";
import { WidgetEditorRegistry } from "./registry";

const { permissions } = vi.hoisted(() => ({ permissions: vi.fn(() => ["pages.read"]) }));
vi.mock("../../../lib/auth-context", () => ({
  useAuth: () => ({ staff: { permissions: permissions() }, api: {} })
}));

function renderEditor({
  rendererKey,
  preset,
  draftPreset = preset,
  activeTab = "content",
  isPage = true,
  locale = "en"
}: {
  rendererKey: string;
  preset: string;
  draftPreset?: string;
  activeTab?: "content" | "advanced";
  isPage?: boolean;
  locale?: "ar" | "en";
}) {
  const widget: SectionEditorSubject = {
    id: "saved-section",
    ownerId: "editor-owner",
    ...(isPage ? { ownerKind: "page" } : {}),
    blockDefinitionId: "block",
    blockKey: "block",
    blockNameAr: "القسم",
    blockNameEn: "Section",
    category: "content",
    rendererDefinitionId: "renderer",
    rendererKey,
    contentAr: {},
    contentEn: {},
    config: { presentation: { preset } },
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };

  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <WidgetEditorRegistry
        activeTab={activeTab}
        onChange={vi.fn()}
        value={{ ...widget, config: { presentation: { preset: draftPreset } } }}
        widget={widget}
      />
    </AdminI18nTestProvider>
  );
}

describe("Page Block collection authoring", () => {
  it("offers the FAQ and FAQ category managers in the saved FAQ Directory Content tab", () => {
    const html = renderEditor({ rendererKey: "faq_accordion", preset: "faqsDirectory" });
    expect(html).toContain("data-collection-manager=");
    expect(html).toContain("FAQs</button>");
    expect(html).toContain("FAQ Categories</button>");
  });

  it("offers the localized Onboarding managers in the saved Onboarding Library", () => {
    const html = renderEditor({
      rendererKey: "onboarding_videos",
      preset: "onboardingLibrary",
      locale: "ar"
    });
    expect(html).toContain("data-collection-manager=");
    expect(html).toContain("فيديوهات التهيئة والاستخدام</button>");
    expect(html).toContain("تصنيفات فيديوهات التهيئة</button>");
  });

  it("excludes default owners, other tabs and renderer/preset pairs, and unsaved preset switches", () => {
    expect(
      renderEditor({ rendererKey: "faq_accordion", preset: "faqsDirectory", isPage: false })
    ).not.toContain("data-collection-manager=");
    expect(
      renderEditor({ rendererKey: "faq_accordion", preset: "faqsDirectory", activeTab: "advanced" })
    ).not.toContain("data-collection-manager=");
    expect(
      renderEditor({ rendererKey: "faq_accordion", preset: "onboardingLibrary" })
    ).not.toContain("data-collection-manager=");
    expect(
      renderEditor({
        rendererKey: "faq_accordion",
        preset: "default",
        draftPreset: "faqsDirectory"
      })
    ).not.toContain("data-collection-manager=");
  });

  it("requires Pages read access without accepting unrelated collection permissions", () => {
    permissions.mockReturnValueOnce(["page_builder.read", "blog.read"]);
    expect(renderEditor({ rendererKey: "faq_accordion", preset: "faqsDirectory" })).not.toContain(
      "data-collection-manager="
    );
  });

  it.each(["faqs", "onboarding"])("retires the standalone %s routes", (segment) => {
    const path = new URL(`../../../app/(protected)/content/${segment}`, import.meta.url);
    const files = existsSync(path) ? readdirSync(path, { recursive: true }) : [];
    expect(files.filter((file) => /(?:^|[\\/])page\.tsx?$/.test(String(file)))).toEqual([]);
  });
});
