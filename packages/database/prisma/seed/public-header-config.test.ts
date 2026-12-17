import { describe, expect, it } from "vitest";

import { publicHomeHeaderConfig, upgradePublicHeaderDefaults } from "./public-home.ts";

describe("public header seed defaults", () => {
  it("uses the approved compact Arabic action labels", () => {
    expect(publicHomeHeaderConfig.actions.map(({ id, label }) => [id, label.ar])).toEqual([
      ["header-login", "تسجيل"],
      ["header-free-trial", "تجربة مجانية"]
    ]);
  });

  it("uses the approved compact English Free Trial label", () => {
    expect(
      publicHomeHeaderConfig.actions.find(({ id }) => id === "header-free-trial")?.label.en
    ).toBe("Free Trial");
  });

  it("upgrades only untouched legacy Arabic action labels", () => {
    const migrated = upgradePublicHeaderDefaults({
      version: 1,
      mode: "light",
      bannerText: { ar: "رسالة مخصصة", en: "Custom message" },
      actions: [
        {
          id: "header-login",
          label: { ar: "تسجيل الدخول", en: "Login" },
          externalLinkKey: "login",
          emphasis: "secondary",
          visibility: { ar: true, en: true }
        },
        {
          id: "header-free-trial",
          label: { ar: "ابدأ التجربة المجانية", en: "Start Free Trial" },
          externalLinkKey: "free_trial",
          emphasis: "primary",
          visibility: { ar: true, en: true }
        }
      ]
    });

    expect(migrated).toMatchObject({
      bannerText: { ar: "رسالة مخصصة", en: "Custom message" },
      actions: [
        { id: "header-login", label: { ar: "تسجيل", en: "Login" } },
        {
          id: "header-free-trial",
          label: { ar: "تجربة مجانية", en: "Free Trial" }
        }
      ]
    });
  });

  it("preserves administrator-customized Arabic action labels", () => {
    expect(
      upgradePublicHeaderDefaults({
        version: 1,
        mode: "light",
        bannerText: { ar: "رسالة مخصصة", en: "Custom message" },
        actions: [
          {
            id: "header-free-trial",
            label: { ar: "نص مخصص", en: "Custom trial" },
            externalLinkKey: "free_trial",
            emphasis: "primary",
            visibility: { ar: true, en: true }
          }
        ]
      })
    ).toBeNull();
  });

  it("preserves an administrator-customized English trial label", () => {
    expect(
      upgradePublicHeaderDefaults({
        version: 1,
        mode: "light",
        bannerText: { ar: "رسالة مخصصة", en: "Custom message" },
        actions: [
          {
            id: "header-free-trial",
            label: { ar: "تجربة مجانية", en: "Try Taskedin" },
            externalLinkKey: "free_trial",
            emphasis: "primary",
            visibility: { ar: true, en: true }
          }
        ]
      })
    ).toBeNull();
  });
});
