import { publicPolicyCtaContentSchema } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PolicyWidgetEditor } from "../../../components/widgets/policy-widget-editor";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { getWidgetEditorFields, widgetEditorConfigs } from "./registry";

describe("Shared section content controls", () => {
  it("gives every managed section heading and description the Hero editing tools", () => {
    for (const [key, config] of Object.entries(widgetEditorConfigs)) {
      for (const field of config.fields) {
        if (field.target !== "content") continue;
        if (field.key === "title" || field.key === "heading") {
          expect(field.kind, key).toBe("textarea");
        }
        if (field.key === "description") expect(field.kind, key).toBe("formattedText");
      }
    }
  });

  it("uses typed managed store destinations without exposing a raw QR URL", () => {
    const mobileShowcaseFields = getWidgetEditorFields("app_store_links", "mobileShowcase");
    const storeDownloadFields = getWidgetEditorFields("app_store_links", "storeDownload");

    for (const fields of [mobileShowcaseFields, storeDownloadFields]) {
      expect(fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: "title", target: "content" }),
          expect.objectContaining({ key: "description", kind: "formattedText" }),
          expect.objectContaining({ key: "mediaId", kind: "media", target: "config" })
        ])
      );
      expect(fields).not.toContainEqual(expect.objectContaining({ key: "qrCodeUrl" }));
    }
    expect(storeDownloadFields.filter(({ kind }) => kind === "cta").map(({ key }) => key)).toEqual([
      "primaryCta",
      "secondaryCta"
    ]);
    expect(storeDownloadFields).not.toContainEqual(
      expect.objectContaining({ kind: "externalLink" })
    );
    expect(mobileShowcaseFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          defaultValue: "app_store",
          externalLinkTypes: ["APP_STORE"],
          key: "appStoreExternalLinkKey",
          kind: "externalLink"
        }),
        expect.objectContaining({
          defaultValue: "google_play",
          externalLinkTypes: ["GOOGLE_PLAY"],
          key: "googlePlayExternalLinkKey",
          kind: "externalLink"
        })
      ])
    );
  });

  it("keeps plain policy text and allows formatted descriptions without raw HTML", () => {
    const title = "Terms\nand conditions";
    const description = "**Updated** rules\n- [Contact us](/contact)";
    const content = { title, description };
    expect(publicPolicyCtaContentSchema.parse(content)).toMatchObject(content);
    expect(
      publicPolicyCtaContentSchema.safeParse({ title, description: "<b>text</b>" }).success
    ).toBe(false);
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PolicyWidgetEditor
          preset="policyHero"
          value={{ status: "ACTIVE", config: {}, contentAr: {}, contentEn: content }}
          onChange={vi.fn()}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain('rows="3"');
    expect(html).toContain('class="formatted-text-toolbar"');
    expect(html).toContain(title);
    expect(html).toContain(description);
  });
});
