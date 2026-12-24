import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { AdminApiClient } from "../../lib/api-client";
import { CmsDestinationPicker } from "./cms-destination-picker";
import { CtaEditor } from "./cta-editor";
import {
  loadCmsDestinationOptions,
  registerCreatedLink,
  type CmsDestinationOptions
} from "./use-cms-destination-options";

const options: CmsDestinationOptions = {
  externalLinks: [
    {
      id: "external-trial",
      key: "free_trial",
      labelAr: "التجربة المجانية",
      labelEn: "Free trial",
      status: "ACTIVE" as const,
      type: "FREE_TRIAL" as const
    }
  ],
  pages: [
    {
      id: "page-features",
      status: "PUBLISHED" as const,
      purpose: "FEATURES_INDEX",
      titleAr: "المميزات",
      titleEn: "Features"
    }
  ]
};

describe("CtaEditor", () => {
  it("renders one bilingual label field and all managed destination choices", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <CtaEditor
          id="hero-primary"
          label="Primary CTA"
          onChange={vi.fn()}
          options={options}
          value={{
            externalLinkKey: "",
            labelAr: "ابدأ الآن",
            labelEn: "Start now",
            link: "",
            pageId: "page-features"
          }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="Switch Primary CTA label to Arabic"');
    expect(markup).toContain('value="Start now"');
    expect(markup).not.toContain('value="ابدأ الآن"');
    expect(markup.match(/aria-label="Switch Primary CTA label to Arabic"/g)).toHaveLength(1);
    expect(markup).toContain("Internal Page");
    expect(markup).toContain("Path or anchor");
    expect(markup).toContain("External Link");
    expect(markup).toContain("Features / المميزات — Published — Features index");
    expect(markup).toContain('aria-label="Clear Primary CTA and its destination"');
  });

  it("shows bilingual managed External Link metadata without exposing its raw URL", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <CtaEditor
          id="hero-primary"
          label="Primary CTA"
          onChange={vi.fn()}
          options={options}
          value={{
            externalLinkKey: "free_trial",
            labelAr: "",
            labelEn: "Start now",
            link: "",
            pageId: ""
          }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Free trial / التجربة المجانية — free_trial — Active");
    expect(markup).not.toContain("https://trial.example.test");
  });

  it("associates legacy warnings with the destination controls", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <CtaEditor
          id="hero-primary"
          label="Primary CTA"
          onChange={vi.fn()}
          options={options}
          value={{
            externalLinkKey: "",
            labelAr: "",
            labelEn: "Start now",
            link: "https://legacy.example.test",
            pageId: ""
          }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-describedby="hero-primary-destination-warning"');
    expect(markup).toContain('id="hero-primary-destination-warning"');
    expect(markup).toContain(
      "Legacy external URL: choose an External Links entry before saving this CTA."
    );
  });

  it("can restrict a collection-owned destination to External Links", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <CmsDestinationPicker
          allowedKinds={["external"]}
          label="Pricing CTA destination"
          onChange={vi.fn()}
          options={options}
          value={{ externalLinkKey: "", link: "", pageId: "" }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("External Link");
    expect(markup).toContain("Select an External Link");
    expect(markup).not.toContain("Internal Page");
    expect(markup).not.toContain("Path or anchor");
  });

  it("localizes shared destination controls and domain labels in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <CtaEditor
          id="hero-primary"
          label="الدعوة الأساسية"
          onChange={vi.fn()}
          options={options}
          value={{
            externalLinkKey: "",
            labelAr: "ابدأ الآن",
            labelEn: "Start now",
            link: "",
            pageId: "page-features"
          }}
        />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("صفحة داخلية");
    expect(markup).toContain("مسار أو رابط داخل الصفحة");
    expect(markup).toContain("رابط خارجي");
    expect(markup).toContain("المميزات / Features — منشورة — فهرس المميزات");
    expect(markup).toContain('aria-label="مسح الدعوة الأساسية والوجهة باللغتين"');
  });

  it("shares one in-flight options request per Admin API client", async () => {
    const api = {
      externalLinks: vi.fn().mockResolvedValue([
        {
          id: "external-trial",
          key: "free_trial",
          labelAr: "التجربة المجانية",
          labelEn: "Free trial",
          status: "ACTIVE",
          type: "FREE_TRIAL"
        },
        {
          id: "archived-store",
          key: "old_app_store",
          labelAr: "متجر قديم",
          labelEn: "Old app store",
          status: "ARCHIVED",
          type: "APP_STORE"
        }
      ]),
      pageOptions: vi.fn().mockResolvedValue([
        {
          id: "page-features",
          purpose: "FEATURES_INDEX",
          status: "PUBLISHED",
          titleAr: "المميزات",
          titleEn: "Features"
        }
      ])
    } as unknown as AdminApiClient;

    const first = loadCmsDestinationOptions(api);
    const second = loadCmsDestinationOptions(api);

    expect(second).toBe(first);
    await expect(first).resolves.toEqual(options);
    expect(api.pageOptions).toHaveBeenCalledTimes(1);
    expect(api.externalLinks).toHaveBeenCalledTimes(1);
    expect((await first).externalLinks[0]?.type).toBe("FREE_TRIAL");
    expect((await first).externalLinks.some((link) => link.status === "ARCHIVED")).toBe(false);
    registerCreatedLink(api, { id: "new", type: "OTHER", status: "ACTIVE", key: "manual_new" });
    const refreshed = await loadCmsDestinationOptions(api);
    expect(refreshed.externalLinks.map((link) => link.key)).toEqual(["free_trial", "manual_new"]);
    expect(api.externalLinks).toHaveBeenCalledTimes(1);
  });
});
