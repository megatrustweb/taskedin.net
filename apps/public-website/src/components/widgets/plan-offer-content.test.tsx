import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { buildPublicMediaMap, selectPublicMedia } from "../../lib/public-media";
import { PlanModuleIcons } from "./plan-offer-content";
import { bootstrap, plan } from "./pricing-page-test-fixtures";

function render(nameEn: string, nameAr: string, custom = false) {
  const source = plan("starter", 0).modules.map((item) => ({ ...item, nameAr, nameEn }));
  const modules = source.map(({ id }) => ({
    id,
    href: null,
    name: nameAr,
    tooltip: "تفاصيل الوحدة",
    icon: custom
      ? selectPublicMedia(buildPublicMediaMap(bootstrap.media), {
          mediaId: "tasks-icon",
          required: false,
          language: "ar",
          usage: "meaningful"
        })
      : null
  }));
  return renderToStaticMarkup(<PlanModuleIcons source={source} modules={modules} language="ar" />);
}

describe("Home plan module icons", () => {
  it("prefers a selected CMS image to a catalog match", () => {
    const html = render("Tasks & Projects", "المهام والمشاريع", true);
    expect(html).toContain('data-media-id="tasks-icon"');
    expect(html).not.toContain("<svg");
  });

  it("matches either managed name and keeps the active language for the hint", () => {
    const arabic = render("Renamed", "الاجتماعات والقرارات");
    const english = render("  Meetings & Decisions  ", "اجتماع");
    for (const html of [arabic, english]) {
      expect(html).toContain("lucide-calendar-check");
      expect(html).toContain("تفاصيل الوحدة");
      expect(html).not.toContain("Meetings");
    }
    expect(english).toContain('aria-label="اجتماع"');
  });

  it("keeps a generic icon and an escaped label for an unfamiliar module", () => {
    const html = render("constructor", "A & B");
    expect(html).toContain("lucide-boxes");
    expect(html).toContain('aria-label="A &amp; B"');
  });
});
