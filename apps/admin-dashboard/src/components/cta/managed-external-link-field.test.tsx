import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import {
  externalLinkChoices,
  manualLinkChoice,
  ManagedExternalLinkFieldView,
  type ManagedExternalLinkFieldViewProps
} from "./managed-external-link-field";
import { manualLinkPayload } from "./manual-external-link-dialog";
import { publicCtaExternalLinkKeySchema } from "@taskedin/shared-types-validation";

const links: ManagedExternalLinkFieldViewProps["links"] = [
  {
    id: "app-store",
    key: "app_store",
    labelAr: "متجر التطبيقات",
    labelEn: "App Store",
    status: "ACTIVE",
    type: "APP_STORE"
  },
  {
    id: "google-play",
    key: "google_play",
    labelAr: "جوجل بلاي",
    labelEn: "Google Play",
    status: "DRAFT",
    type: "GOOGLE_PLAY"
  }
];

describe("ManagedExternalLinkFieldView", () => {
  it("places Manual before the empty option, retained values and saved destinations", () => {
    const choices = externalLinkChoices(
      [{ value: "active", label: "Active" }],
      "old",
      "Manual",
      "Choose"
    );
    expect(choices.map((option) => option.value)).toEqual([manualLinkChoice, "", "old", "active"]);
    expect(choices[0]?.label).toBe("Manual");
    expect(choices[2]?.disabled).toBe(true);
    expect(publicCtaExternalLinkKeySchema.safeParse(manualLinkChoice).success).toBe(false);
  });
  it("creates a validated active link with a CTA-compatible key and independently authored labels", () => {
    const link = manualLinkPayload(
      "APP_STORE",
      " https://example.com/app ",
      { ar: "التطبيق", en: "App" },
      true
    );
    expect(link).toMatchObject({
      type: "APP_STORE",
      url: "https://example.com/app",
      status: "ACTIVE",
      labelAr: "التطبيق",
      labelEn: "App",
      visibleInAr: true,
      visibleInEn: true,
      openInNewTab: true
    });
    expect(publicCtaExternalLinkKeySchema.safeParse(link?.key).success).toBe(true);
    expect(
      manualLinkPayload("OTHER", "https://example.org/a?x=2", { ar: "", en: "" }, false)?.labelEn
    ).toBe("example.org");
  });
  it.each(["", "/pricing", "//example.org", "javascript:bad", "https://name@example.org"])(
    "rejects invalid manual URL %s",
    (url) => {
      expect(manualLinkPayload("OTHER", url, { ar: "", en: "" }, false)).toBeUndefined();
    }
  );
  it.each([
    ["iOS App Store link", ["APP_STORE"] as const, "app_store", "google_play", "Active"],
    ["Android Google Play link", ["GOOGLE_PLAY"] as const, "google_play", "app_store", "Draft"]
  ])(
    "filters %s by managed external-link type",
    (label, externalLinkTypes, included, excluded, status) => {
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <ManagedExternalLinkFieldView
            externalLinkTypes={externalLinkTypes}
            label={label}
            links={links}
            onChange={vi.fn()}
            value={included}
          />
        </AdminI18nTestProvider>
      );

      expect(markup).toContain(`value="${included}"`);
      expect(markup).not.toContain(`value="${excluded}"`);
      expect(markup).toContain(`— ${status}`);
      expect(markup).not.toContain("https://");
    }
  );

  it("localizes managed-link options in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ManagedExternalLinkFieldView
          externalLinkTypes={["APP_STORE"]}
          label="رابط متجر iOS"
          links={links}
          onChange={vi.fn()}
          value="app_store"
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("اختر رابطًا مُدارًا…");
    expect(markup).toContain("متجر التطبيقات / App Store — app_store — نشط");
  });
});
