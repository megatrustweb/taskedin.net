import { describe, expect, it } from "vitest";

type Schema = {
  parse(input: unknown): Record<string, unknown>;
  safeParse(input: unknown): { success: boolean; data?: unknown; error?: unknown };
};
type Resolution = {
  data: Record<string, unknown>;
  issues: Array<{ path: PropertyKey[]; message: string }>;
};

const publicContracts = (await import("./index.ts")) as unknown as {
  publicHeaderConfigSchema?: Schema;
  publicNavigationMetadataSchema?: Schema;
  publicFooterContentSchema?: Schema;
  resolvePublicHeaderConfig?: (input: unknown) => Resolution;
  resolvePublicNavigationMetadata?: (input: unknown) => Resolution;
  resolvePublicFooterContent?: (input: unknown) => Resolution;
};

function requiredExport<T>(value: T | undefined, name: string): T {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as T;
}

describe("publicHeaderConfigSchema", () => {
  it("accepts only optional opaque hex announcement colors", () => {
    const schema = requiredExport(
      publicContracts.publicHeaderConfigSchema,
      "publicHeaderConfigSchema"
    );
    const colors = { bannerTextColor: "#FFFfff", bannerBackgroundColor: "#30203f" };
    expect(schema.parse(colors)).toMatchObject(colors);
    expect(schema.parse({})).not.toHaveProperty("bannerTextColor");
    for (const field of Object.keys(colors)) {
      for (const value of ["red", "#abc", "#ffffff00", "url(/image)", "#ff0000; opacity:0"]) {
        expect(schema.safeParse({ [field]: value }).success).toBe(false);
      }
    }
  });
  it("accepts the shared CTA presets only and keeps existing actions valid", () => {
    const schema = requiredExport(
      publicContracts.publicHeaderConfigSchema,
      "publicHeaderConfigSchema"
    );
    const action = { id: "start", label: { ar: "ابدأ", en: "Start" }, link: "/features" };
    expect(schema.safeParse({ actions: [action] }).success).toBe(true);
    expect(schema.safeParse({ actions: [{ ...action, buttonStyle: "heroPrimary" }] }).success).toBe(
      true
    );
    expect(
      schema.safeParse({ actions: [{ ...action, buttonStyle: "unknown-style" }] }).success
    ).toBe(false);
    expect(
      schema.safeParse({ actions: [{ ...action, buttonStyle: { background: "red" } }] }).success
    ).toBe(false);
  });
  it("accepts optional manually authored marketing-banner text and actions keyed to external links", () => {
    const schema = requiredExport(
      publicContracts.publicHeaderConfigSchema,
      "publicHeaderConfigSchema"
    );

    const result = schema.safeParse({
      bannerText: {
        ar: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.",
        en: "Turn daily work into clear, measurable progress with Taskedin."
      },
      actions: [
        {
          id: "trial-action",
          label: { ar: "ابدأ", en: "Start" },
          externalLinkKey: "free_trial",
          emphasis: "primary",
          visibility: { ar: true, en: true }
        }
      ],
      mobileMenuLabel: { ar: "القائمة", en: "Menu" }
    });

    expect(result.success).toBe(true);
  });

  it("rejects arbitrary URLs, dark mode, and raw markup in header values", () => {
    const schema = requiredExport(
      publicContracts.publicHeaderConfigSchema,
      "publicHeaderConfigSchema"
    );

    expect(
      schema.safeParse({
        actions: [
          {
            id: "trial-action",
            label: { ar: "ابدأ", en: "Start" },
            externalLinkKey: "free_trial",
            emphasis: "primary",
            visibility: { ar: true, en: true },
            url: "https://official.example.test/trial"
          }
        ]
      }).success
    ).toBe(false);
    expect(schema.safeParse({ mode: "dark" }).success).toBe(false);
    expect(
      schema.safeParse({ bannerText: { ar: "نص", en: "<strong>Update</strong>" } }).success
    ).toBe(false);
  });

  it("accepts Page and safe path header destinations and rejects conflicting targets", () => {
    const schema = requiredExport(
      publicContracts.publicHeaderConfigSchema,
      "publicHeaderConfigSchema"
    );
    const action = {
      id: "features-action",
      label: { ar: "المميزات", en: "Features" },
      emphasis: "secondary",
      visibility: { ar: true, en: true }
    };

    expect(schema.safeParse({ actions: [{ ...action, pageId: "page-features" }] }).success).toBe(
      true
    );
    expect(schema.safeParse({ actions: [{ ...action, link: "/features" }] }).success).toBe(true);
    expect(
      schema.safeParse({
        actions: [{ ...action, pageId: "page-features", externalLinkKey: "free_trial" }]
      }).success
    ).toBe(false);
  });
});

describe("publicNavigationMetadataSchema", () => {
  it("accepts allowlisted menu presentation data and media references", () => {
    const schema = requiredExport(
      publicContracts.publicNavigationMetadataSchema,
      "publicNavigationMetadataSchema"
    );

    expect(
      schema.safeParse({
        presentation: "megaMenu",
        columns: 3,
        featuredMediaId: "media-navigation-feature",
        iconMediaId: "media-navigation-icon",
        badge: { ar: "جديد", en: "New" }
      }).success
    ).toBe(true);
  });

  it.each(["rawHtml", "css", "script", "style"])("rejects the %s field", (field) => {
    const schema = requiredExport(
      publicContracts.publicNavigationMetadataSchema,
      "publicNavigationMetadataSchema"
    );

    expect(
      schema.safeParse({ presentation: "default", [field]: "<script>alert(1)</script>" }).success
    ).toBe(false);
  });
});

describe("publicFooterContentSchema", () => {
  it("allows exactly one safe destination per navigation and policy link", () => {
    const schema = requiredExport(
      publicContracts.publicFooterContentSchema,
      "publicFooterContentSchema"
    );
    const label = { ar: "المميزات", en: "Features" };
    const valid = (fields: Record<string, unknown>) =>
      schema.safeParse({
        navigationGroups: [{ id: "group", title: label, items: [{ id: "item", label, ...fields }] }]
      }).success;
    expect(valid({ externalLinkKey: "help_center" })).toBe(true);
    expect(valid({ url: "/features#start" })).toBe(true);
    expect(valid({ url: "https://example.com", openInNewTab: true })).toBe(true);
    expect(valid({ url: "/features", openInNewTab: true })).toBe(false);
    expect(valid({ url: "javascript:bad" })).toBe(false);
    expect(valid({ url: "//example.com" })).toBe(false);
    expect(valid({ url: "/features", label: { ar: "", en: "" } })).toBe(false);
    expect(valid({ url: "/features", navigationItemId: "features" })).toBe(false);
    expect(valid({ navigationItemId: "features", externalLinkKey: "help_center" })).toBe(false);
    expect(valid({})).toBe(false);
  });

  it("accepts localized groups, display-only contacts, external-link keys, and profile media", () => {
    const schema = requiredExport(
      publicContracts.publicFooterContentSchema,
      "publicFooterContentSchema"
    );

    expect(
      schema.safeParse({
        brandDescription: { ar: "وصف", en: "Description" },
        navigationGroups: [
          {
            id: "company",
            title: { ar: "الشركة", en: "Company" },
            items: [
              {
                id: "about",
                label: { ar: "عن", en: "About" },
                navigationItemId: "navigation-about"
              }
            ]
          }
        ],
        policyGroups: [],
        contactValues: [
          {
            id: "phone",
            label: { ar: "الهاتف", en: "Phone" },
            value: { ar: "+20 000", en: "+20 000" }
          }
        ],
        socialLinks: [
          {
            id: "social-one",
            label: { ar: "منصة", en: "Platform" },
            externalLinkKey: "social_one"
          }
        ],
        platformLinks: [],
        companyProfile: {
          label: { ar: "الملف", en: "Profile" },
          mediaId: "media-company-profile"
        }
      }).success
    ).toBe(true);
  });

  it("rejects raw HTML and direct social destinations", () => {
    const schema = requiredExport(
      publicContracts.publicFooterContentSchema,
      "publicFooterContentSchema"
    );

    expect(
      schema.safeParse({ brandDescription: { ar: "وصف", en: "<div>Description</div>" } }).success
    ).toBe(false);
    expect(
      schema.safeParse({
        socialLinks: [
          {
            id: "social-one",
            label: { ar: "منصة", en: "Platform" },
            externalLinkKey: "social_one",
            url: "https://social.example.test/taskedin"
          }
        ]
      }).success
    ).toBe(false);
  });
});

describe("public shell safe resolvers", () => {
  it("returns normalized defaults and issues instead of throwing on invalid persisted values", () => {
    const resolveHeader = requiredExport(
      publicContracts.resolvePublicHeaderConfig,
      "resolvePublicHeaderConfig"
    );
    const resolveNavigation = requiredExport(
      publicContracts.resolvePublicNavigationMetadata,
      "resolvePublicNavigationMetadata"
    );
    const resolveFooter = requiredExport(
      publicContracts.resolvePublicFooterContent,
      "resolvePublicFooterContent"
    );

    const header = resolveHeader({ mode: "dark" });
    const navigation = resolveNavigation({ presentation: "immersive" });
    const footer = resolveFooter({ rawHtml: "<footer>unsafe</footer>" });

    expect(header.data).toMatchObject({ version: 1, mode: "light", actions: [] });
    expect(navigation.data).toEqual({ version: 1, presentation: "default" });
    expect(footer.data).toMatchObject({
      version: 1,
      navigationGroups: [],
      policyGroups: [],
      contactValues: [],
      socialLinks: [],
      platformLinks: []
    });
    expect(header.issues.length).toBeGreaterThan(0);
    expect(navigation.issues.length).toBeGreaterThan(0);
    expect(footer.issues.length).toBeGreaterThan(0);
  });
});
