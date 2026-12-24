import {
  defaultPublicHeaderConfig,
  defaultPublicNavigationMetadata,
  defaultPublicTheme,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import { buildPublicMediaMap } from "./public-media";
import { buildPublicShellModel } from "./public-shell-model";
import type {
  JsonValue,
  PublicBootstrap,
  PublicExternalLink,
  PublicNavigationItem,
  PublicPage,
  SupportedLanguage
} from "./types";

const homePage: PublicPage = {
  id: "home",
  purpose: "HOME",
  slugAr: "الرئيسية",
  slugEn: "home",
  titleAr: "الرئيسية",
  titleEn: "Home"
};

function navigationItem(
  id: string,
  overrides: Partial<PublicNavigationItem> = {}
): PublicNavigationItem {
  return {
    children: [],
    id,
    labelAr: `${id}-ar`,
    labelEn: `${id}-en`,
    metadata: defaultPublicNavigationMetadata,
    ordering: 0,
    ...overrides
  };
}

function externalLink(
  id: string,
  key: string,
  overrides: Partial<PublicExternalLink> = {}
): PublicExternalLink {
  return {
    id,
    key,
    labelAr: `${key}-ar`,
    labelEn: `${key}-en`,
    openInNewTab: false,
    url: `https://example.com/${key}`,
    visibleInAr: true,
    visibleInEn: true,
    ...overrides
  };
}

function bootstrap(overrides: Partial<PublicBootstrap> = {}): PublicBootstrap {
  return {
    branding: {
      brandNameAr: "تاسكدإن",
      brandNameEn: "Taskedin"
    },
    defaultLanguage: "en",
    externalLinks: [],
    footer: [],
    header: defaultPublicHeaderConfig,
    media: [],
    navigation: [],
    theme: defaultPublicTheme,
    validationIssues: [],
    ...overrides,
    routeCatalogue: overrides.routeCatalogue ?? []
  };
}

function model(
  data: PublicBootstrap,
  language: SupportedLanguage = "en",
  page: PublicPage = homePage
) {
  return buildPublicShellModel(data, language, page, buildPublicMediaMap(data.media));
}

describe("buildPublicShellModel navigation", () => {
  it.each(["ar", "en"] as const)(
    "keeps footer-only destinations out of the %s header and forwards announcement colors",
    (language) => {
      const content = {
        version: 1,
        navigationGroups: [
          {
            id: "links",
            title: { ar: "روابط", en: "Links" },
            items: [
              { id: "link", label: { ar: "عن الشركة", en: "About" }, navigationItemId: "about" }
            ]
          }
        ]
      };
      const colors = { bannerTextColor: "#fffcff", bannerBackgroundColor: "#30203f" };
      const data = bootstrap({
        header: {
          ...defaultPublicHeaderConfig,
          ...colors,
          bannerText: { ar: "مرحبًا", en: "Welcome" }
        },
        navigation: [
          navigationItem("about", {
            url: "/about",
            metadata: { ...defaultPublicNavigationMetadata, footerOnly: true }
          }),
          navigationItem("home", { url: "/" })
        ],
        footer: [
          {
            id: "footer",
            titleAr: "روابط",
            titleEn: "Links",
            ordering: 1,
            contentAr: content,
            contentEn: content
          }
        ]
      });
      const result = model(data, language);
      expect(result.header).toMatchObject(colors);
      expect(result.navigation.map((item) => item.id)).toEqual(["home"]);
      expect(result.footer.groups[0]?.links[0]).toMatchObject({ href: "/about" });
    }
  );
  it("marks the current page and its owning navigation branch", () => {
    const data = bootstrap({
      navigation: [
        navigationItem("home-navigation", {
          pageId: "home",
          url: "/"
        }),
        navigationItem("features-navigation", {
          children: [
            navigationItem("reports-navigation", {
              pageId: "reports",
              url: "/features/reports"
            })
          ]
        })
      ]
    });

    const home = model(data).navigation;
    const reports = model(data, "en", {
      id: "reports",
      slugAr: "التقارير",
      slugEn: "reports",
      titleAr: "التقارير",
      titleEn: "Reports"
    }).navigation;

    expect(home.map((item) => ({ current: item.current, id: item.id }))).toEqual([
      { current: true, id: "home-navigation" },
      { current: false, id: "features-navigation" }
    ]);
    expect(reports[1]).toMatchObject({ current: true });
    expect(reports[1]?.children[0]).toMatchObject({ current: true });
  });

  it("keeps stable recursive order, applies locale visibility recursively, and retains linkless parents", () => {
    const media: PublicMedia[] = [
      {
        altTextAr: "عرض مميز",
        altTextEn: "Featured preview",
        height: 160,
        id: "featured-media",
        mimeType: "image/png",
        url: "/uploads/featured.png",
        variants: [],
        width: 240
      },
      {
        altTextAr: "",
        altTextEn: "",
        height: 24,
        id: "child-icon",
        mimeType: "image/svg+xml",
        url: "/uploads/icon.svg",
        variants: [],
        width: 24
      }
    ];
    const data = bootstrap({
      media,
      navigation: [
        navigationItem("group", {
          children: [
            navigationItem("hidden-child", {
              ordering: 0,
              url: "/hidden",
              visibleInAr: false
            }),
            navigationItem("first-child", {
              labelAr: "الطفل الأول",
              metadata: {
                ...defaultPublicNavigationMetadata,
                iconMediaId: "child-icon"
              },
              ordering: 1,
              url: "/first"
            }),
            navigationItem("tied-child", {
              labelAr: "الطفل المتعادل",
              ordering: 1,
              url: "/tied"
            }),
            navigationItem("last-child", {
              children: [
                navigationItem("grandchild", {
                  labelAr: "الحفيد",
                  ordering: 0,
                  url: "/grandchild"
                })
              ],
              labelAr: "الطفل الأخير",
              ordering: 2
            })
          ],
          labelAr: "المجموعة",
          metadata: {
            badge: { ar: "مميز", en: "Featured" },
            columns: 3,
            featuredMediaId: "featured-media",
            presentation: "megaMenu",
            version: 1
          },
          ordering: 1
        }),
        navigationItem("same-order", {
          labelAr: "التالي",
          ordering: 1,
          url: "/same"
        }),
        navigationItem("later", { labelAr: "الأخير", ordering: 2, url: "/later" }),
        navigationItem("empty", { ordering: 3 }),
        navigationItem("hidden-parent", {
          children: [navigationItem("hidden-descendant", { url: "/must-not-promote" })],
          ordering: 0,
          visibleInAr: false
        })
      ]
    });

    const result = model(data, "ar");

    expect(result.navigation.map((item) => item.id)).toEqual(["group", "same-order", "later"]);
    expect(result.navigation[0]).toMatchObject({
      badge: "مميز",
      columns: 3,
      label: "المجموعة",
      metadata: {
        columns: 3,
        featuredMediaId: "featured-media",
        presentation: "megaMenu"
      },
      presentation: "megaMenu"
    });
    expect(result.navigation[0]?.href).toBeUndefined();
    expect(result.navigation[0]?.children.map((item) => item.id)).toEqual([
      "first-child",
      "tied-child",
      "last-child"
    ]);
    expect(result.navigation[0]?.children[2]?.children[0]?.label).toBe("الحفيد");
    expect(result.navigation[0]?.featuredMedia).toMatchObject({
      alt: "عرض مميز",
      id: "featured-media",
      status: "ready"
    });
    expect(result.navigation[0]?.children[0]?.iconMedia).toMatchObject({
      alt: "",
      decorative: true,
      id: "child-icon",
      status: "ready"
    });
  });

  it("prioritizes localized internal, then safe direct internal/external, then external-link ID", () => {
    const data = bootstrap({
      externalLinks: [
        externalLink("cms-external", "linked_destination", {
          openInNewTab: true,
          url: "https://external.example/path"
        })
      ],
      navigation: [
        navigationItem("localized", {
          externalLinkId: "cms-external",
          url: "https://direct.example/path",
          urlEn: "/localized"
        }),
        navigationItem("direct-internal", {
          url: "/direct-internal",
          urlEn: "javascript:alert(1)"
        }),
        navigationItem("direct-external", { url: "https://direct.example/path" }),
        navigationItem("external-id", { externalLinkId: "cms-external" }),
        navigationItem("unsafe", {
          externalLinkId: "missing",
          url: "javascript:alert(1)",
          urlEn: "//evil.example/path"
        })
      ]
    });

    const result = model(data).navigation;

    expect(result.map((item) => item.id)).toEqual([
      "localized",
      "direct-internal",
      "direct-external",
      "external-id"
    ]);
    expect(result[0]).toMatchObject({ href: "/localized", kind: "internal", openInNewTab: false });
    expect(result[1]).toMatchObject({
      href: "/direct-internal",
      kind: "internal",
      openInNewTab: false
    });
    expect(result[2]).toMatchObject({
      href: "https://direct.example/path",
      kind: "external",
      openInNewTab: false
    });
    expect(result[2]).not.toHaveProperty("externalLinkKey");
    expect(result[3]).toMatchObject({
      externalLinkKey: "linked_destination",
      href: "https://external.example/path",
      kind: "external",
      openInNewTab: true,
      tracking: {
        eventName: "external_link_click",
        eventParams: { externalLinkKey: "linked_destination", placement: "navigation" }
      }
    });
  });
});

describe("buildPublicShellModel header", () => {
  it("builds a localized CMS-managed marketing banner without exposing contact utility content", () => {
    const data = bootstrap({
      branding: {
        brandNameAr: "تاسكدإن",
        brandNameEn: "Taskedin",
        contactDisplayValues: {
          address: "TBD - to be provided by client",
          email: "hello@taskedin.com",
          phone: "+1 (800) TASKEDIN",
          whatsapp: "javascript:alert(1)"
        }
      },
      header: {
        ...defaultPublicHeaderConfig,
        bannerText: {
          ar: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.",
          en: "Turn daily work into clear, measurable progress with Taskedin."
        }
      }
    });

    expect(model(data, "en").header).toMatchObject({
      marketingBannerText: "Turn daily work into clear, measurable progress with Taskedin."
    });
    expect(model(data, "ar").header).toMatchObject({
      marketingBannerText: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن."
    });
    expect(model(data, "en").header).not.toHaveProperty("utilityContacts");
  });

  it("resolves stable login, trial, store, platform, and social keys with tracking data", () => {
    const keys = ["login", "free_trial", "app_store", "web_platform", "linkedin"];
    const data = bootstrap({
      externalLinks: keys.map((key, index) =>
        externalLink(`external-${index}`, key, { openInNewTab: index > 0 })
      ),
      header: {
        ...defaultPublicHeaderConfig,
        actions: keys.map((key, index) => ({
          emphasis: index === 1 ? "primary" : "text",
          externalLinkKey: key,
          id: `action-${index}`,
          label: { ar: `${key}-ar`, en: `${key}-en` },
          visibility: { ar: true, en: true }
        })),
        bannerText: { ar: "رسالة", en: "Message" }
      }
    });

    const result = model(data);

    expect(result.header.marketingBannerText).toBe("Message");
    expect(result.header.actions.map((action) => action.externalLinkKey)).toEqual(keys);
    expect(result.header.actions.map((action) => action.openInNewTab)).toEqual([
      false,
      true,
      true,
      true,
      true
    ]);
    expect(result.header.actions[1]?.tracking).toEqual({
      eventName: "free_trial_cta_click",
      eventParams: { externalLinkKey: "free_trial", placement: "header" }
    });
    expect(result.header.actions[2]?.tracking?.eventName).toBe("app_store_click");
  });

  it("resolves header actions from Page IDs, safe paths, and managed external links", () => {
    const data = bootstrap({
      externalLinks: [externalLink("trial", "free_trial", { openInNewTab: true })],
      routeCatalogue: [
        { id: "features", parentId: null, slugAr: "المميزات", slugEn: "features" },
        { id: "reports", parentId: "features", slugAr: "التقارير", slugEn: "reports" }
      ],
      header: {
        ...defaultPublicHeaderConfig,
        actions: [
          {
            emphasis: "secondary",
            id: "page-action",
            buttonStyle: "slideArrow",
            label: { ar: "التقارير", en: "Reports" },
            pageId: "reports",
            visibility: { ar: true, en: true }
          },
          {
            emphasis: "text",
            id: "path-action",
            label: { ar: "تواصل", en: "Contact" },
            link: "/contact-us",
            visibility: { ar: true, en: true }
          },
          {
            emphasis: "primary",
            externalLinkKey: "free_trial",
            id: "external-action",
            buttonStyle: "sectionPrimary",
            label: { ar: "تجربة", en: "Trial" },
            visibility: { ar: true, en: true }
          }
        ]
      }
    });

    expect(model(data).header.actions).toMatchObject([
      {
        href: "/features/reports",
        id: "page-action",
        buttonStyle: "slideArrow",
        kind: "internal",
        openInNewTab: false
      },
      { href: "/contact-us", id: "path-action", kind: "internal", openInNewTab: false },
      {
        externalLinkKey: "free_trial",
        href: "https://example.com/free_trial",
        id: "external-action",
        buttonStyle: "sectionPrimary",
        kind: "external",
        openInNewTab: true
      }
    ]);
  });

  it("defensively excludes persisted English and Arabic Dark/theme actions even when resolvable", () => {
    const data = bootstrap({
      externalLinks: [
        externalLink("dark-link", "color_scheme"),
        externalLink("theme-link", "appearance"),
        externalLink("safe-link", "login")
      ],
      header: {
        ...defaultPublicHeaderConfig,
        actions: [
          {
            emphasis: "text",
            externalLinkKey: "color_scheme",
            id: "dark-mode-toggle",
            label: { ar: "داكن", en: "Dark" },
            visibility: { ar: true, en: true }
          },
          {
            emphasis: "text",
            externalLinkKey: "appearance",
            id: "theme_switcher",
            label: { ar: "الوضع الداكن", en: "Theme" },
            visibility: { ar: true, en: true }
          },
          {
            emphasis: "secondary",
            externalLinkKey: "login",
            id: "login",
            label: { ar: "دخول", en: "Login" },
            visibility: { ar: true, en: true }
          }
        ]
      }
    });

    expect(model(data, "en").header.actions.map((action) => action.id)).toEqual(["login"]);
    expect(model(data, "ar").header.actions.map((action) => action.id)).toEqual(["login"]);
  });

  it("omits empty utility data and unsafe or unresolved actions", () => {
    const data = bootstrap({
      externalLinks: [
        externalLink("unsafe", "unsafe", { url: "javascript:alert(1)" }),
        externalLink("hidden", "hidden", { visibleInEn: false })
      ],
      header: {
        ...defaultPublicHeaderConfig,
        actions: [
          {
            emphasis: "primary",
            externalLinkKey: "unsafe",
            id: "unsafe",
            label: { ar: "غير آمن", en: "Unsafe" },
            visibility: { ar: true, en: true }
          },
          {
            emphasis: "primary",
            externalLinkKey: "hidden",
            id: "hidden",
            label: { ar: "مخفي", en: "Hidden" },
            visibility: { ar: true, en: true }
          }
        ],
        bannerText: { ar: "", en: "   " }
      }
    });

    expect(model(data).header).toMatchObject({
      actions: [],
      marketingBannerText: null
    });
    expect(model(data).header).not.toHaveProperty("utilityContacts");
  });
});

describe("buildPublicShellModel localization", () => {
  const nestedPage: PublicPage = {
    id: "reports",
    parent: {
      id: "features",
      slugAr: "المميزات",
      slugEn: "features",
      titleAr: "المميزات",
      titleEn: "Features"
    },
    slugAr: "التقارير",
    slugEn: "reports",
    titleAr: "التقارير",
    titleEn: "Reports"
  };

  it("builds equivalent nested language paths and Home href when English is default", () => {
    const result = model(bootstrap({ defaultLanguage: "en" }), "en", nestedPage);

    expect(result.brand.homeHref).toBe("/");
    expect(result.languageSwitch).toMatchObject({
      href: "/ar/المميزات/التقارير",
      label: "AR",
      language: "ar",
      tracking: {
        eventName: "language_switch_click",
        eventParams: { from: "en", to: "ar" }
      }
    });
  });

  it("builds equivalent nested language paths and Home href when Arabic is default", () => {
    const result = model(bootstrap({ defaultLanguage: "ar" }), "ar", nestedPage);

    expect(result.brand.homeHref).toBe("/");
    expect(result.languageSwitch).toMatchObject({
      href: "/en/features/reports",
      label: "EN",
      language: "en"
    });
    expect(model(bootstrap({ defaultLanguage: "ar" }), "en").brand.homeHref).toBe("/en");
    expect(model(bootstrap({ defaultLanguage: "en" }), "ar").brand.homeHref).toBe("/ar");
  });

  it("uses the alternate-language home route for the hidden not-found composition", () => {
    const notFoundPage: PublicPage = {
      ...nestedPage,
      purpose: "NOT_FOUND",
      template: {
        key: "custom_hidden_page_preset",
        nameAr: "صفحة غير موجودة",
        nameEn: "Page Not Found"
      }
    };

    expect(
      model(bootstrap({ defaultLanguage: "en" }), "en", notFoundPage).languageSwitch.href
    ).toBe("/ar");
    expect(
      model(bootstrap({ defaultLanguage: "ar" }), "ar", notFoundPage).languageSwitch.href
    ).toBe("/en");
  });

  it("localizes labels and ARIA text while preserving Arabic source DOM order", () => {
    const data = bootstrap({
      navigation: [
        navigationItem("one", { labelAr: "الأول", labelEn: "First", ordering: 1, url: "/one" }),
        navigationItem("two", {
          children: [navigationItem("nested", { labelAr: "متداخل", url: "/nested" })],
          labelAr: "الثاني",
          labelEn: "Second",
          ordering: 2
        })
      ]
    });

    const result = model(data, "ar");

    expect(result.direction).toBe("rtl");
    expect(result.navigation.map((item) => item.label)).toEqual(["الأول", "الثاني"]);
    expect(result.navigation[1]).toMatchObject({
      overviewLabel: "نظرة عامة على الثاني",
      toggleLabel: "فتح قائمة الثاني"
    });
    expect(result.labels).toMatchObject({
      backdrop: "إغلاق القائمة",
      closeMenu: "إغلاق القائمة",
      primaryNavigation: "التنقل الرئيسي"
    });
    expect(result.labels).not.toHaveProperty("themeUnavailable");
    expect(result.languageSwitch.ariaLabel).toBe("التبديل إلى الإنجليزية");
  });
});

describe("buildPublicShellModel footer", () => {
  it("localizes manual footer paths and keeps managed destinations and tab preferences separate", () => {
    const label = { ar: "المميزات", en: "Features" };
    const content: JsonValue = {
      version: 1,
      navigationGroups: [
        {
          id: "product",
          title: label,
          items: [
            { id: "manual", label, url: "/features#list" },
            { id: "absolute", label, url: "https://example.com/help", openInNewTab: true },
            { id: "managed", label, externalLinkKey: "support" },
            { id: "missing", label, externalLinkKey: "unavailable" }
          ]
        }
      ]
    };
    const data = bootstrap({
      routeCatalogue: [{ id: "features", parentId: null, slugAr: "المميزات", slugEn: "features" }],
      externalLinks: [externalLink("help", "support")],
      footer: [
        {
          id: "footer",
          ordering: 0,
          titleAr: "التذييل",
          titleEn: "Footer",
          contentAr: content,
          contentEn: content
        }
      ]
    });
    const links = model(data, "ar").footer.groups[0]?.links;
    expect(links).toHaveLength(3);
    expect(decodeURI(links?.[0]?.href ?? "")).toBe("/ar/المميزات#list");
    expect(links?.[0]).toMatchObject({ label: "المميزات", openInNewTab: false, kind: "internal" });
    expect(links?.[1]).toMatchObject({
      href: "https://example.com/help",
      openInNewTab: true,
      kind: "external"
    });
    expect(links?.[2]).toMatchObject({
      href: "https://example.com/support",
      tracking: { eventParams: { externalLinkKey: "support", placement: "footer" } }
    });
    expect(model(data).footer.groups[0]?.links[0]).toMatchObject({
      label: "Features",
      href: "/features#list"
    });
  });

  it("normalizes the full structured footer with recursive nav, policies, contact, media, and tracked external keys", () => {
    const media: PublicMedia[] = [
      {
        altTextAr: "",
        altTextEn: "",
        height: 24,
        id: "social-icon",
        mimeType: "image/svg+xml",
        url: "/uploads/social.svg",
        variants: [],
        width: 24
      },
      {
        altTextAr: "",
        altTextEn: "",
        id: "company-profile",
        mimeType: "application/pdf",
        url: "/uploads/company-profile.pdf",
        variants: []
      }
    ];
    const navigation = [
      navigationItem("parent", {
        children: [
          navigationItem("child", {
            children: [navigationItem("deep", { labelEn: "Deep destination", url: "/deep" })]
          })
        ]
      })
    ];
    const data = bootstrap({
      externalLinks: [
        externalLink("social", "linkedin", { openInNewTab: true }),
        externalLink("platform", "app_store", { openInNewTab: true })
      ],
      footer: [
        {
          contentAr: {},
          contentEn: {
            brandDescription: { ar: "وصف منظم", en: "Structured description" },
            companyProfile: {
              label: { ar: "ملف الشركة", en: "Company profile" },
              mediaId: "company-profile"
            },
            contactValues: [
              {
                id: "email",
                label: { ar: "البريد", en: "Email" },
                value: { ar: "hello@example.com", en: "hello@example.com" }
              }
            ],
            navigationGroups: [
              {
                id: "product",
                items: [
                  {
                    id: "deep-link",
                    label: { ar: "وجهة عميقة", en: "Deep destination" },
                    navigationItemId: "deep"
                  }
                ],
                title: { ar: "المنتج", en: "Product" }
              }
            ],
            platformLinks: [
              {
                externalLinkKey: "app_store",
                id: "app-store",
                label: { ar: "متجر التطبيقات", en: "App Store" }
              }
            ],
            policyGroups: [
              {
                id: "legal",
                items: [
                  {
                    id: "policy-link",
                    label: { ar: "السياسة", en: "Policy" },
                    navigationItemId: "deep"
                  }
                ],
                title: { ar: "قانوني", en: "Legal" }
              }
            ],
            socialLinks: [
              {
                externalLinkKey: "linkedin",
                iconMediaId: "social-icon",
                id: "linkedin",
                label: { ar: "لينكدإن", en: "LinkedIn" }
              }
            ],
            version: 1
          },
          id: "structured",
          ordering: 1,
          titleAr: "التذييل",
          titleEn: "Footer"
        }
      ],
      media,
      navigation
    });

    const result = model(data).footer;

    expect(result.brandDescription).toBe("Structured description");
    expect(result.groups[0]).toMatchObject({
      id: "product",
      links: [{ href: "/deep", kind: "internal", label: "Deep destination" }],
      title: "Product"
    });
    expect(result.policyGroups[0]?.links[0]).toMatchObject({ href: "/deep", kind: "internal" });
    expect(result.contacts).toEqual([{ id: "email", label: "Email", value: "hello@example.com" }]);
    expect(result.socialLinks[0]).toMatchObject({
      externalLinkKey: "linkedin",
      iconMedia: { alt: "", decorative: true, id: "social-icon", status: "ready" },
      kind: "external",
      openInNewTab: true,
      tracking: {
        eventName: "external_link_click",
        eventParams: { externalLinkKey: "linkedin", placement: "footer" }
      }
    });
    expect(result.platformLinks[0]).toMatchObject({
      externalLinkKey: "app_store",
      tracking: { eventName: "app_store_click" }
    });
    expect(result.companyProfile).toMatchObject({
      href: "/uploads/company-profile.pdf",
      kind: "external",
      label: "Company profile",
      tracking: {
        eventName: "company_profile_download_click",
        eventParams: { mediaId: "company-profile", placement: "footer" }
      }
    });
    const withFallback = {
      ...data,
      branding: { companyProfileMediaId: "new-profile" },
      media: data.media.map((item) =>
        item.id === "company-profile"
          ? { ...item, id: "new-profile", url: "/uploads/new.pdf" }
          : item
      )
    };
    expect(model(withFallback).footer.companyProfile).toMatchObject({
      href: "/uploads/new.pdf",
      tracking: { eventParams: { mediaId: "new-profile" } }
    });
    expect(model({ ...withFallback, footer: [] }).footer.companyProfile).toBeNull();
  });

  it("preserves seeded legacy strings, string arrays, safe HTML, and localized direct links", () => {
    const data = bootstrap({
      routeCatalogue: [
        { id: "privacy", parentId: null, slugAr: "privacy-policy", slugEn: "privacy-policy" }
      ],
      footer: [
        {
          contentAr: "ملاحظة عربية",
          contentEn: "English note",
          id: "plain",
          ordering: 1,
          titleAr: "نص",
          titleEn: "Text"
        },
        {
          contentAr: ["الأول", { ignored: true }, "الثاني"],
          contentEn: ["First", { ignored: true }, "Second"],
          id: "array",
          ordering: 2,
          titleAr: "قائمة",
          titleEn: "List"
        },
        {
          contentAr: { html: "<strong>آمن</strong><script>alert(1)</script>" },
          contentEn: { html: "<strong>Safe</strong><img src=x onerror=alert(1)>" },
          id: "html",
          ordering: 3,
          titleAr: "HTML",
          titleEn: "HTML"
        },
        {
          contentAr: {
            placement: "policy",
            links: [
              { labelAr: "رابط عربي", labelEn: "English link", url: "/safe" },
              { label: "الخصوصية", url: "/privacy-policy" },
              { label: "احتياطي", url: "https://example.com/fallback" },
              { labelAr: "غير آمن", url: "javascript:alert(1)" }
            ]
          },
          contentEn: { placement: "policy", links: [{ label: "Privacy", url: "/privacy-policy" }] },
          id: "links",
          ordering: 4,
          titleAr: "روابط",
          titleEn: "Links"
        },
        {
          contentAr: [],
          contentEn: [],
          id: "empty",
          ordering: 5,
          titleAr: "عنوان فارغ",
          titleEn: "Empty title"
        }
      ]
    });

    const result = model(data, "ar").footer;

    expect(result.groups.map((group) => group.id)).toEqual(["plain", "array", "html"]);
    expect(result.policyGroups.map((group) => group.id)).toEqual(["links"]);
    expect(result.groups[0]?.text).toBe("ملاحظة عربية");
    expect(result.groups[1]?.items).toEqual(["الأول", "الثاني"]);
    expect(result.groups[2]?.html).toBe("<strong>آمن</strong>alert(1)");
    expect(result.policyGroups[0]?.links).toMatchObject([
      { href: "/safe", kind: "internal", label: "رابط عربي" },
      { href: "/ar/privacy-policy", kind: "internal", label: "الخصوصية" },
      { href: "https://example.com/fallback", kind: "external", label: "احتياطي" }
    ]);
    expect(model(data).footer.policyGroups[0]?.links[0]?.href).toBe("/privacy-policy");
    expect(model({ ...data, defaultLanguage: "ar" }).footer.policyGroups[0]?.links[0]?.href).toBe(
      "/en/privacy-policy"
    );
    expect(JSON.stringify(result)).not.toContain("[object Object]");
    expect(JSON.stringify(result)).not.toContain("javascript:");
    expect(JSON.stringify(result)).not.toContain("عنوان فارغ");
  });

  it("omits empty and malformed footer groups instead of inventing placeholders", () => {
    const data = bootstrap({
      footer: [
        {
          contentAr: null,
          contentEn: { links: [{ label: "Unsafe", url: "javascript:alert(1)" }] },
          id: "unsafe",
          titleAr: "غير آمن",
          titleEn: "Unsafe group"
        },
        {
          contentAr: [],
          contentEn: [],
          id: "empty",
          titleAr: "فارغ",
          titleEn: "Links"
        }
      ]
    });

    expect(model(data).footer).toMatchObject({
      contacts: [],
      groups: [],
      platformLinks: [],
      policyGroups: [],
      socialLinks: []
    });
  });
});
