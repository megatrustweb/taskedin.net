import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const permissions = vi.hoisted(() => ["app_download.read"]);
vi.mock("../../../lib/auth-context", () => ({
  useAuth: () => ({ api: {}, staff: { permissions } })
}));
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import type { SectionEditorSubject, SectionEditorValue } from "../composition-editor/types";
import { homeSectionConfigs } from "./families/home-fields";
import { StructuredSectionEditor } from "./structured-section-editor";

function subject(preset: "mobileShowcase" | "storeDownload"): SectionEditorSubject {
  return {
    id: "section-app-download",
    ownerId: "page-home",
    blockDefinitionId: "block-app-download",
    blockKey: `home.app_store_links.${preset}`,
    blockNameAr: "تحميل التطبيق",
    blockNameEn: "App download",
    category: "home",
    rendererDefinitionId: "renderer-app-download",
    rendererKey: "app_store_links",
    contentAr: {},
    contentEn: {},
    config: { presentation: { preset, widgetKey: "app_store_links" } },
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
}

function renderEditor(
  preset: "mobileShowcase" | "storeDownload",
  activeTab: "content" | "style" | "advanced"
) {
  const widget = subject(preset);
  const value: SectionEditorValue = {
    contentAr: widget.contentAr,
    contentEn: widget.contentEn,
    config: widget.config,
    status: widget.status
  };
  return renderToStaticMarkup(
    <>
      <StructuredSectionEditor
        activeTab={activeTab}
        config={homeSectionConfigs.app_store_links!}
        onChange={vi.fn()}
        value={value}
        widget={widget}
      />
    </>
  );
}

describe("StructuredSectionEditor app-download routing", () => {
  it("shows routing guidance and read-only metrics only for mobileShowcase Advanced", () => {
    const markup = renderEditor("mobileShowcase", "advanced");

    expect(markup).toContain("App download routing");
    expect(markup).toContain("tracked Taskedin URL");
    expect(markup).toContain('href="/settings/external-links"');
    expect(markup).toContain("Loading scan metrics");
  });

  it.each([
    ["storeDownload", "advanced"],
    ["mobileShowcase", "content"],
    ["mobileShowcase", "style"]
  ] as const)("does not show metrics for %s on %s", (preset, activeTab) => {
    expect(renderEditor(preset, activeTab)).not.toContain("App download routing");
  });

  it("localizes routing guidance and metrics for Arabic administrators", () => {
    const widget = subject("mobileShowcase");
    const value: SectionEditorValue = {
      contentAr: widget.contentAr,
      contentEn: widget.contentEn,
      config: widget.config,
      status: widget.status
    };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <>
          <StructuredSectionEditor
            activeTab="advanced"
            config={homeSectionConfigs.app_store_links!}
            onChange={vi.fn()}
            value={value}
            widget={widget}
          />
        </>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("توجيه رابط تنزيل التطبيق");
    expect(markup).toContain("رابط Taskedin المُدار والقابل للتتبع");
    expect(markup).toContain("جارٍ تحميل إحصاءات المسح");
  });
});
it("keeps metrics unavailable for staff without scan access", () => {
  const current = permissions.pop()!;
  try {
    expect(renderEditor("mobileShowcase", "advanced")).not.toContain("Loading scan metrics");
  } finally {
    permissions.push(current);
  }
});
