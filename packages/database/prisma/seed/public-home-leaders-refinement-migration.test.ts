import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  leadersDescriptionAr,
  leadersDescriptionEn,
  migratePublicHomeLeadersRefinementV1,
  publicHomeLeadersRefinementMigrationKey
} from "./public-home-leaders-refinement-migration.ts";

function legacyState(): PublicHomeBatch1WidgetState {
  return {
    config: {
      mediaId: "previous-leaders-media",
      presentation: { preset: "editorialFeature", widgetKey: "benefits" },
      seedMigrations: { publicHomeBatch1V1: true }
    },
    contentAr: {
      benefits: [
        { description: "اعرف فورًا ما اكتمل وما تأخر وما يحتاج إلى انتباه." },
        { description: "قلّل اجتماعات الحالة واستبدلها بلوحات متابعة واضحة." },
        { description: "عزّز مساءلة الفريق بالتذكيرات والتصعيد المنظم." },
        { description: "اربط الاستراتيجية بالتنفيذ عبر لوحات مهام مرتبطة بالأهداف." }
      ],
      eyebrow: "للقادة",
      primaryCtaLabel: "اكتشف طريقة العمل",
      title: "مصمم لصنّاع القرار"
    },
    contentEn: {
      benefits: [
        {
          description:
            "Get instant visibility into what's done, what's late, and what needs attention."
        },
        { description: "Eliminate status meetings - dashboards replace manual check-ins." },
        {
          description: "Hold your team accountable with automatic escalation and reminders."
        },
        {
          description: "Align strategy with execution through OKR-linked task boards."
        }
      ],
      eyebrow: "FOR LEADERS",
      primaryCtaLabel: "See How It Works",
      title: "Designed for Decision Makers"
    },
    key: "benefits"
  };
}

describe("migratePublicHomeLeadersRefinementV1", () => {
  it("consolidates untouched Leaders content and selects the approved CMS media", () => {
    const result = migratePublicHomeLeadersRefinementV1(
      legacyState(),
      "approved-leaders-media",
      "previous-leaders-media"
    );

    expect(result.changed).toBe(true);
    expect(result.contentEn).toMatchObject({
      benefits: [],
      description: leadersDescriptionEn,
      primaryCtaLabel: "Get Started Free",
      secondaryCtaLabel: "Explore Features",
      title: "Turn strategy into visible, accountable execution"
    });
    expect(result.contentAr).toMatchObject({
      benefits: [],
      description: leadersDescriptionAr,
      primaryCtaLabel: "ابدأ مجانًا",
      secondaryCtaLabel: "استكشف المميزات",
      title: "حوّل الاستراتيجية إلى تنفيذ واضح ومسؤول"
    });
    expect(result.config).toMatchObject({
      mediaId: "approved-leaders-media",
      primaryCtaExternalLinkKey: "free_trial",
      secondaryCtaLink: "/features",
      seedMigrations: {
        publicHomeBatch1V1: true,
        [publicHomeLeadersRefinementMigrationKey]: true
      }
    });
  });

  it("preserves customized Leaders content and becomes idempotent after recording the marker", () => {
    const current = legacyState();
    current.contentEn.title = "Custom leadership title";
    current.contentAr.title = "عنوان قيادة مخصص";
    current.config.mediaId = "custom-media";

    const result = migratePublicHomeLeadersRefinementV1(
      current,
      "approved-leaders-media",
      "previous-leaders-media"
    );
    const repeated = migratePublicHomeLeadersRefinementV1(
      result,
      "approved-leaders-media",
      "previous-leaders-media"
    );

    expect(result.changed).toBe(true);
    expect(result.contentEn.title).toBe("Custom leadership title");
    expect(result.contentAr.title).toBe("عنوان قيادة مخصص");
    expect(result.config.mediaId).toBe("custom-media");
    expect(repeated.changed).toBe(false);
  });

  it("preserves config-only media and action customizations", () => {
    const current = legacyState();
    current.config.mediaId = "custom-media";
    current.config.primaryCtaLink = "/custom-start";
    current.config.secondaryCtaExternalLinkKey = "book_demo";

    const result = migratePublicHomeLeadersRefinementV1(
      current,
      "approved-leaders-media",
      "previous-leaders-media"
    );

    expect(result.config).toMatchObject({
      mediaId: "custom-media",
      primaryCtaLink: "/custom-start",
      secondaryCtaExternalLinkKey: "book_demo"
    });
    expect(result.config).not.toHaveProperty("primaryCtaExternalLinkKey");
    expect(result.config).not.toHaveProperty("secondaryCtaLink");
  });

  it("preserves custom secondary labels while migrating remaining legacy copy", () => {
    const current = legacyState();
    current.contentEn.secondaryCtaLabel = "Custom secondary action";
    current.contentAr.secondaryCtaLabel = "إجراء ثانوي مخصص";

    const result = migratePublicHomeLeadersRefinementV1(
      current,
      "approved-leaders-media",
      "previous-leaders-media"
    );

    expect(result.contentEn.secondaryCtaLabel).toBe("Custom secondary action");
    expect(result.contentAr.secondaryCtaLabel).toBe("إجراء ثانوي مخصص");
    expect(result.contentEn.title).toBe("Turn strategy into visible, accountable execution");
    expect(result.contentAr.title).toBe("حوّل الاستراتيجية إلى تنفيذ واضح ومسؤول");
  });

  it("does not clear enriched legacy benefits with additional Admin-authored fields", () => {
    const current = legacyState();
    const benefitsEn = current.contentEn.benefits as Array<Record<string, unknown>>;
    const benefitsAr = current.contentAr.benefits as Array<Record<string, unknown>>;
    benefitsEn[0] = { ...benefitsEn[0], title: "Custom benefit title", url: "/custom-benefit" };
    benefitsAr[0] = { ...benefitsAr[0], title: "عنوان فائدة مخصص", url: "/custom-benefit" };

    const result = migratePublicHomeLeadersRefinementV1(
      current,
      "approved-leaders-media",
      "previous-leaders-media"
    );

    expect(result.contentEn.benefits).toEqual(current.contentEn.benefits);
    expect(result.contentAr.benefits).toEqual(current.contentAr.benefits);
  });
});
