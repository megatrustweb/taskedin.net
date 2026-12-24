import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PricingModule } from "../../lib/types";
import { moduleForm, modulePayload, moduleValidationKey } from "./pricing-module-form";
import { PricingModuleIcon } from "./pricing-module-icon";

const version = { createdAt: "2025-01-20T12:10:00.000Z", updatedAt: "2025-02-03T10:11:12.000Z" };
const moduleItem: PricingModule = {
  ...version,
  id: "m1",
  nameAr: "التقارير",
  nameEn: "Reports",
  ordering: 1,
  iconMediaId: "media1"
};

describe("Plan modules", () => {
  it("round-trips module images, supports explicit removal and rejects invalid orders", () => {
    const form = moduleForm(moduleItem, 2);
    expect(modulePayload(form)).toMatchObject({
      iconMediaId: "media1",
      ordering: 1,
      nameAr: moduleItem.nameAr,
      nameEn: moduleItem.nameEn
    });
    form.iconMediaId = "";
    expect(modulePayload(form)).toMatchObject({ iconMediaId: null });
    form.ordering = "1.5";
    expect(moduleValidationKey(form)).toBe("pricing.validation.order");
  });

  it("round-trips a gallery fallback and preserves the selected module destination only", () => {
    const form = moduleForm({ ...moduleItem, iconKey: "clock", linkPageId: "details" }, 0);
    expect(modulePayload(form)).toMatchObject({
      iconKey: "clock",
      iconMediaId: "media1",
      linkPageId: "details",
      linkUrl: null
    });
    form.linkKind = "external";
    form.linkUrl = "https://example.test/product";
    expect(moduleValidationKey(form)).toBeNull();
    expect(modulePayload(form)).toMatchObject({ linkPageId: null, linkUrl: form.linkUrl });
    form.linkUrl = "javascript:alert(1)";
    expect(moduleValidationKey(form)).toBe("pricing.validation.link");
    form.linkUrl = "https://staff:secret@example.test";
    expect(moduleValidationKey(form)).toBe("pricing.validation.link");
    form.linkKind = "none";
    expect(modulePayload(form)).toMatchObject({ linkPageId: null, linkUrl: null });
  });

  it("uses the image in preference to the gallery icon in the plan preview", () => {
    const images = new Map([["media1", "/uploads/report.png"]]);
    const html = renderToStaticMarkup(<PricingModuleIcon item={moduleItem} images={images} />);
    expect(html).toContain('src="/uploads/report.png"');
    expect(html).not.toContain("<svg");
    expect(renderToStaticMarkup(<PricingModuleIcon item={moduleItem} />)).toContain("<svg");
  });

  it("rejects invalid gallery keys and URL authority credentials, including empty ones", () => {
    const form = moduleForm({ ...moduleItem, iconKey: "not-in-gallery" }, 0);
    expect(moduleValidationKey(form)).toBe("pricing.validation.malformed");
    const link = moduleForm({ ...moduleItem, linkUrl: "https://@example.test" }, 0);
    expect(moduleValidationKey(link)).toBe("pricing.validation.link");
  });
});
