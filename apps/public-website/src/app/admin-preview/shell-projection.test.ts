import { describe, it, expect } from "vitest";
import {
  defaultPublicHeaderConfig,
  defaultPublicNavigationMetadata,
  defaultPublicTheme
} from "@taskedin/shared-types-validation";
import type { PublicBootstrap } from "../../lib/types";
import { shellSchema, projectShell } from "./shell-projection";

const common = { ordering: 0, visibleInAr: true, visibleInEn: true };
const root = {
  ...common,
  id: "main",
  labelEn: "Features",
  labelAr: "المميزات",
  metadata: { ...defaultPublicNavigationMetadata, presentation: "megaMenu" as const }
};
const child = {
  ...root,
  id: "child",
  parentId: root.id,
  pageId: "detail",
  metadata: defaultPublicNavigationMetadata
};
const draft = { kind: "header" as const, navigation: [child, root] };

describe("Shell preview boundary", () => {
  it("rejects hidden fields, duplicate identifiers, broken parents and cycles", () => {
    for (const row of [
      { ...child, createdById: "staff" },
      { ...child, parentId: "absent" },
      { ...child, parentId: "child" },
      { ...child, id: root.id },
      { ...child, metadata: { columns: 42 } }
    ])
      expect(shellSchema.safeParse({ ...draft, navigation: [root, row] }).success).toBe(false);
  });
  it("allows the existing policies bar and rejects unsafe links", () => {
    const make = (url: string) => ({
      kind: "footer",
      footer: [
        {
          ...common,
          id: "policy",
          contentAr: { placement: "policy", links: [{ url }] },
          contentEn: { links: [] }
        }
      ]
    });
    expect(shellSchema.safeParse(make("/privacy-policy")).success).toBe(true);
    expect(shellSchema.safeParse(make("javascript:alert(1)")).success).toBe(false);
  });
  it("keeps the feature icon for a mega menu child and leaves the published shell intact", () => {
    const bootstrap: PublicBootstrap = {
      theme: defaultPublicTheme,
      header: defaultPublicHeaderConfig,
      defaultLanguage: "ar",
      media: [],
      externalLinks: [],
      footer: [],
      validationIssues: [],
      routeCatalogue: [],
      navigation: [
        {
          ...root,
          children: [
            {
              ...child,
              metadata: { ...child.metadata, iconMediaId: "phone" },
              children: [],
              featureIconKey: "target"
            }
          ]
        }
      ]
    };
    const preview = projectShell(bootstrap, {
      ...draft,
      header: { bannerText: { ar: "جديد", en: "New" } }
    });
    expect(preview.navigation[0]?.children[0]?.metadata.iconMediaId).toBe("phone");
    expect(preview.header.bannerText?.en).toBe("New");
    expect(bootstrap.header.bannerText).toBeUndefined();
  });
});
