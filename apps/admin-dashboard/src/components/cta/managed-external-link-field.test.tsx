import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import {
  ManagedExternalLinkFieldView,
  type ManagedExternalLinkFieldViewProps
} from "./managed-external-link-field";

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
