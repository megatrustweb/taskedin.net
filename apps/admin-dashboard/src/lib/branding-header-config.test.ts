import { describe, expect, it } from "vitest";

import {
  addHeaderAction,
  moveHeaderAction,
  readHeaderActions,
  readMarketingBannerText,
  removeHeaderAction,
  updateHeaderAction,
  updateMarketingBannerText
} from "./branding-header-config";

const configuredHeader = {
  version: 1 as const,
  mode: "light" as const,
  bannerText: {
    ar: "رسالة عربية",
    en: "English message"
  },
  actions: [
    {
      id: "header-login",
      label: { ar: "دخول", en: "Login" },
      externalLinkKey: "login",
      emphasis: "secondary" as const,
      visibility: { ar: true, en: true }
    },
    {
      id: "header-free-trial",
      label: { ar: "تجربة مجانية", en: "Free Trial" },
      externalLinkKey: "free_trial",
      emphasis: "primary" as const,
      visibility: { ar: true, en: true }
    }
  ],
  mobileMenuLabel: { ar: "القائمة", en: "Menu" }
};

describe("branding header configuration", () => {
  it("reads the bilingual banner from a validated header configuration", () => {
    expect(readMarketingBannerText(configuredHeader)).toEqual({
      ar: "رسالة عربية",
      en: "English message"
    });
  });

  it("updates one language without losing actions or the other language", () => {
    const updated = updateMarketingBannerText(configuredHeader, "en", "Updated announcement");

    expect(updated.bannerText).toEqual({
      ar: "رسالة عربية",
      en: "Updated announcement"
    });
    expect(updated.actions).toEqual(configuredHeader.actions);
  });

  it("uses safe defaults when legacy configuration is missing", () => {
    const updated = updateMarketingBannerText(null, "ar", "رسالة جديدة");

    expect(updated.bannerText).toEqual({ ar: "رسالة جديدة", en: "" });
    expect(updated.version).toBe(1);
    expect(updated.mode).toBe("light");
  });

  it("updates one action without losing bilingual labels, sibling actions, or banner state", () => {
    const next = updateHeaderAction(configuredHeader, "header-free-trial", (action) => ({
      ...action,
      label: { ...action.label, en: "Try Taskedin" },
      pageId: "pricing-page",
      externalLinkKey: undefined
    }));

    expect(next.bannerText).toEqual(configuredHeader.bannerText);
    expect(next.actions[0]).toEqual(configuredHeader.actions[0]);
    expect(next.actions[1]).toMatchObject({
      label: { ar: "تجربة مجانية", en: "Try Taskedin" },
      pageId: "pricing-page"
    });
    expect(next.actions[1]).not.toHaveProperty("externalLinkKey", "free_trial");
  });

  it("adds, removes, and moves actions immutably with stable IDs and a six-action cap", () => {
    const added = addHeaderAction(configuredHeader);
    const addedId = added.actions.at(-1)?.id ?? "";

    expect(addedId).toMatch(/^header-action-[0-9a-f-]{36}$/);
    expect(added.actions.slice(0, 2)).toEqual(configuredHeader.actions);
    expect(added.actions.at(-1)).toMatchObject({
      emphasis: "secondary",
      label: { ar: "", en: "" },
      link: "/",
      visibility: { ar: true, en: true }
    });
    expect(configuredHeader.actions).toHaveLength(2);

    const moved = moveHeaderAction(added, addedId, -1);
    expect(readHeaderActions(moved).map((action) => action.id)).toEqual([
      "header-login",
      addedId,
      "header-free-trial"
    ]);

    const removed = removeHeaderAction(moved, "header-login");
    expect(readHeaderActions(removed).map((action) => action.id)).toEqual([
      addedId,
      "header-free-trial"
    ]);

    let capped: unknown = configuredHeader;
    for (let index = 0; index < 8; index += 1) capped = addHeaderAction(capped);
    expect(readHeaderActions(capped)).toHaveLength(6);
  });
});
