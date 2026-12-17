import { describe, expect, it } from "vitest";

import {
  migratePublicAboutExperience,
  migratePublicAboutExperienceV2,
  publicAboutExperienceCopyV3MigrationKey,
  publicAboutTimelineV4MigrationKey,
  publicAboutTimelineV5MigrationKey,
  publicAboutExperienceV2MigrationKey,
  type PublicAboutExperienceWidgetState
} from "./public-about-experience-migration.js";

function state(
  preset: string,
  contentEn: Record<string, unknown>,
  contentAr: Record<string, unknown> = contentEn
): PublicAboutExperienceWidgetState {
  return {
    config: { presentation: { preset }, seedMigrations: {} },
    contentAr,
    contentEn,
    key: preset === "aboutOriginTimeline" ? "how_it_works" : "cards_grid"
  };
}

const oldTimelineEn = {
  steps: [
    { id: "need", title: "Make work visible" },
    { id: "direction", title: "Connect action to decisions" },
    { id: "platform", title: "Support Arabic-first operations" }
  ],
  title: "Where Taskedin Started"
};

const oldTimelineAr = {
  steps: [
    { id: "need", title: "إظهار العمل بوضوح" },
    { id: "direction", title: "ربط القرارات بالتنفيذ" },
    { id: "platform", title: "دعم التشغيل العربي أولاً" }
  ],
  title: "كيف بدأ Taskedin"
};

const desiredTimeline: PublicAboutExperienceWidgetState = {
  config: { presentation: { preset: "aboutOriginTimeline" } },
  contentAr: {
    steps: [
      { id: "operational-need", mediaId: "media-1" },
      { id: "arabic-foundation", mediaId: "media-2" },
      { id: "structured-work", mediaId: "media-3" },
      { id: "project-visibility", mediaId: "media-4" },
      { id: "meeting-action", mediaId: "media-4" },
      { id: "accountability", mediaId: "media-5" },
      { id: "shared-context", mediaId: "media-6" },
      { id: "decision-clarity", mediaId: "media-6" },
      { id: "connected-operations", mediaId: "media-7" }
    ],
    title: "رحلة نحو تشغيل أكثر وضوحًا"
  },
  contentEn: {
    steps: [
      { id: "operational-need", mediaId: "media-1" },
      { id: "arabic-foundation", mediaId: "media-2" },
      { id: "structured-work", mediaId: "media-3" },
      { id: "project-visibility", mediaId: "media-4" },
      { id: "meeting-action", mediaId: "media-4" },
      { id: "accountability", mediaId: "media-5" },
      { id: "shared-context", mediaId: "media-6" },
      { id: "decision-clarity", mediaId: "media-6" },
      { id: "connected-operations", mediaId: "media-7" }
    ],
    title: "A journey toward clearer operations"
  },
  key: "how_it_works"
};

describe("About experience V2 seed migration", () => {
  it("upgrades the exact legacy three-step timeline to the nine-step CMS journey", () => {
    const migrated = migratePublicAboutExperienceV2(
      state("aboutOriginTimeline", oldTimelineEn, oldTimelineAr),
      desiredTimeline
    );

    expect(migrated.changed).toBe(true);
    expect((migrated.contentEn.steps as Array<{ id: string }>).map(({ id }) => id)).toEqual([
      "operational-need",
      "arabic-foundation",
      "structured-work",
      "project-visibility",
      "meeting-action",
      "accountability",
      "shared-context",
      "decision-clarity",
      "connected-operations"
    ]);
    expect(migrated.contentAr.steps as Array<{ id: string }>).toHaveLength(9);
    expect(migrated.config.seedMigrations).toMatchObject({
      [publicAboutExperienceV2MigrationKey]: true
    });
  });

  it("preserves independently authored collections instead of replacing them", () => {
    const custom = state(
      "aboutOriginTimeline",
      { steps: [{ id: "customer-story", title: "Customer-authored milestone" }] },
      { steps: [{ id: "customer-story", title: "مرحلة كتبها العميل" }] }
    );

    expect(migratePublicAboutExperienceV2(custom, desiredTimeline)).toEqual({
      ...custom,
      changed: false
    });
  });

  it("is idempotent after applying the migration marker", () => {
    const migrated = migratePublicAboutExperienceV2(
      state("aboutOriginTimeline", oldTimelineEn, oldTimelineAr),
      desiredTimeline
    );

    expect(migratePublicAboutExperienceV2(migrated, desiredTimeline)).toEqual({
      ...migrated,
      changed: false
    });
  });
});

const previousTimelineEn = {
  description:
    "Taskedin is shaped around one practical goal: help teams carry context from a need, through execution, into accountable decisions.",
  eyebrow: "THE TASKEDIN JOURNEY",
  steps: [
    {
      id: "operational-need",
      label: "01 · THE OPERATIONAL NEED",
      title: "Bring scattered work into view",
      description:
        "Gather tasks, owners, deadlines, and updates in one operational space so the team can see what needs attention."
    },
    {
      id: "arabic-foundation",
      label: "02 · ARABIC-FIRST FOUNDATION",
      title: "Make the workspace feel native",
      description:
        "Support independently managed Arabic and English experiences for teams that operate across both languages."
    },
    {
      id: "structured-work",
      label: "03 · TASKS & OWNERSHIP",
      title: "Give every responsibility a clear owner",
      description:
        "Structure priorities, dependencies, due dates, and progress so everyday execution stays understandable."
    },
    {
      id: "meeting-action",
      label: "04 · MEETINGS TO ACTION",
      title: "Carry decisions into accountable follow-up",
      description:
        "Document meeting outcomes, assign next steps, and keep actions connected to the context that created them."
    },
    {
      id: "accountability",
      label: "05 · PERFORMANCE VISIBILITY",
      title: "See progress with the right context",
      description:
        "Connect daily work to indicators and reports that help managers understand movement, pressure, and risk."
    },
    {
      id: "decision-clarity",
      label: "06 · DECISION CLARITY",
      title: "Turn live signals into the next decision",
      description:
        "Bring status, workload, blockers, and outcomes together so leaders can act without rebuilding the picture manually."
    },
    {
      id: "connected-operations",
      label: "07 · CONNECTED OPERATIONS",
      title: "Keep the operating rhythm connected",
      description:
        "Unify tasks, meetings, reporting, and accountability in a system that can grow with the way the organization works."
    }
  ],
  title: "A journey toward clearer operations"
};

const previousTimelineAr = {
  description:
    "يتشكل Taskedin حول هدف عملي واحد: مساعدة الفرق على الحفاظ على السياق من الاحتياج إلى التنفيذ ثم إلى القرارات المسؤولة.",
  eyebrow: "رحلة Taskedin",
  steps: [
    {
      id: "operational-need",
      label: "01 · الاحتياج التشغيلي",
      title: "اجمع العمل المتفرق في رؤية واحدة",
      description:
        "اجمع المهام والمسؤولين والمواعيد والتحديثات في مساحة تشغيلية واحدة ليعرف الفريق ما يحتاج إلى الانتباه."
    },
    {
      id: "arabic-foundation",
      label: "02 · أساس عربي أولاً",
      title: "اجعل مساحة العمل أقرب إلى الفريق",
      description:
        "ادعم تجربتين عربية وإنجليزية تُدار كل منهما بصورة مستقلة للفرق التي تعمل باللغتين."
    },
    {
      id: "structured-work",
      label: "03 · المهام والمسؤوليات",
      title: "امنح كل مسؤولية صاحبًا واضحًا",
      description: "نظّم الأولويات والاعتماديات والمواعيد والتقدم ليبقى التنفيذ اليومي مفهومًا."
    },
    {
      id: "meeting-action",
      label: "04 · من الاجتماعات إلى التنفيذ",
      title: "حوّل القرارات إلى متابعة مسؤولة",
      description:
        "وثّق نتائج الاجتماعات وأسند الخطوات التالية واحتفظ بالإجراءات مرتبطة بالسياق الذي أنشأها."
    },
    {
      id: "accountability",
      label: "05 · رؤية الأداء",
      title: "شاهد التقدم في سياقه الصحيح",
      description:
        "اربط العمل اليومي بالمؤشرات والتقارير التي تساعد المديرين على فهم الحركة والضغط والمخاطر."
    },
    {
      id: "decision-clarity",
      label: "06 · وضوح القرار",
      title: "حوّل الإشارات الحية إلى القرار التالي",
      description:
        "اجمع الحالة والأحمال والمعوقات والنتائج حتى يتخذ القادة قراراتهم دون إعادة بناء الصورة يدويًا."
    },
    {
      id: "connected-operations",
      label: "07 · تشغيل مترابط",
      title: "حافظ على إيقاع تشغيلي مترابط",
      description: "وحّد المهام والاجتماعات والتقارير والمساءلة في نظام ينمو مع طريقة عمل المؤسسة."
    }
  ],
  title: "رحلة نحو تشغيل أكثر وضوحًا"
};

const previousTimelineV4En = {
  description:
    "Taskedin is shaped around one practical goal: help teams carry context from a need, through execution, into accountable decisions.",
  eyebrow: "THE TASKEDIN JOURNEY",
  steps: [
    {
      dateLabel: "18 JAN 2020 · DEMO DATE",
      id: "operational-need",
      label: "01 · THE OPERATIONAL NEED",
      title: "Bring scattered work into view",
      description:
        "Gather tasks, owners, deadlines, and updates in one operational space so the team can see what needs attention.",
      mediaId: "legacy-media-1"
    },
    {
      dateLabel: "07 SEP 2020 · DEMO DATE",
      id: "arabic-foundation",
      label: "02 · ARABIC-FIRST FOUNDATION",
      title: "Make the workspace feel native",
      description:
        "Support independently managed Arabic and English experiences for teams that operate across both languages.",
      mediaId: "legacy-media-2"
    },
    {
      dateLabel: "24 MAR 2021 · DEMO DATE",
      id: "structured-work",
      label: "03 · TASKS & OWNERSHIP",
      title: "Give every responsibility a clear owner",
      description:
        "Structure priorities, dependencies, due dates, and progress so everyday execution stays understandable.",
      mediaId: "legacy-media-3"
    },
    {
      dateLabel: "12 NOV 2021 · DEMO DATE",
      id: "project-visibility",
      label: "04 · PROJECTS & WORKSPACES",
      title: "Organize projects without losing the daily view",
      description:
        "Group related work into practical projects and workspaces while keeping owners, status, and dependencies easy to scan.",
      mediaId: "legacy-media-4"
    },
    {
      dateLabel: "05 JUL 2022 · DEMO DATE",
      id: "meeting-action",
      label: "05 · MEETINGS TO ACTION",
      title: "Carry decisions into accountable follow-up",
      description:
        "Document meeting outcomes, assign next steps, and keep actions connected to the context that created them.",
      mediaId: "legacy-media-5"
    },
    {
      dateLabel: "21 FEB 2023 · DEMO DATE",
      id: "accountability",
      label: "06 · PERFORMANCE VISIBILITY",
      title: "See progress with the right context",
      description:
        "Connect daily work to indicators and reports that help managers understand movement, pressure, and risk.",
      mediaId: "legacy-media-6"
    },
    {
      dateLabel: "14 OCT 2023 · DEMO DATE",
      id: "shared-context",
      label: "07 · FILES & SHARED CONTEXT",
      title: "Keep evidence and updates beside the work",
      description:
        "Keep files, notes, and operational updates close to the responsibility they explain so context survives every handoff.",
      mediaId: "legacy-media-7"
    },
    {
      dateLabel: "09 JUN 2024 · DEMO DATE",
      id: "decision-clarity",
      label: "08 · DECISION CLARITY",
      title: "Turn live signals into the next decision",
      description:
        "Bring status, workload, blockers, and outcomes together so leaders can act without rebuilding the picture manually.",
      mediaId: "legacy-media-8"
    },
    {
      dateLabel: "26 APR 2025 · DEMO DATE",
      id: "connected-operations",
      label: "09 · CONNECTED OPERATIONS",
      title: "Keep the operating rhythm connected",
      description:
        "Unify tasks, meetings, reporting, and accountability in a system that can grow with the way the organization works.",
      mediaId: "legacy-media-9"
    }
  ],
  title: "A journey toward clearer operations"
};

const previousTimelineV4Ar = {
  description:
    "يتشكل Taskedin حول هدف عملي واحد: مساعدة الفرق على الحفاظ على السياق من الاحتياج إلى التنفيذ ثم إلى القرارات المسؤولة.",
  eyebrow: "رحلة Taskedin",
  steps: [
    {
      dateLabel: "18 يناير 2020 · تاريخ تجريبي",
      id: "operational-need",
      label: "01 · الاحتياج التشغيلي",
      title: "اجمع العمل المتفرق في رؤية واحدة",
      description:
        "اجمع المهام والمسؤولين والمواعيد والتحديثات في مساحة تشغيلية واحدة ليعرف الفريق ما يحتاج إلى الانتباه.",
      mediaId: "legacy-media-1-ar"
    },
    {
      dateLabel: "07 سبتمبر 2020 · تاريخ تجريبي",
      id: "arabic-foundation",
      label: "02 · أساس عربي أولاً",
      title: "اجعل مساحة العمل أقرب إلى الفريق",
      description:
        "ادعم تجربتين عربية وإنجليزية تُدار كل منهما بصورة مستقلة للفرق التي تعمل باللغتين.",
      mediaId: "legacy-media-2-ar"
    },
    {
      dateLabel: "24 مارس 2021 · تاريخ تجريبي",
      id: "structured-work",
      label: "03 · المهام والمسؤوليات",
      title: "امنح كل مسؤولية صاحبًا واضحًا",
      description: "نظّم الأولويات والاعتماديات والمواعيد والتقدم ليبقى التنفيذ اليومي مفهومًا.",
      mediaId: "legacy-media-3-ar"
    },
    {
      dateLabel: "12 نوفمبر 2021 · تاريخ تجريبي",
      id: "project-visibility",
      label: "04 · المشاريع ومساحات العمل",
      title: "نظّم المشاريع دون فقدان الرؤية اليومية",
      description:
        "اجمع الأعمال المرتبطة ضمن مشاريع ومساحات عملية مع إبقاء المسؤولين والحالة والاعتماديات سهلة القراءة.",
      mediaId: "legacy-media-4-ar"
    },
    {
      dateLabel: "05 يوليو 2022 · تاريخ تجريبي",
      id: "meeting-action",
      label: "05 · من الاجتماعات إلى التنفيذ",
      title: "حوّل القرارات إلى متابعة مسؤولة",
      description:
        "وثّق نتائج الاجتماعات وأسند الخطوات التالية واحتفظ بالإجراءات مرتبطة بالسياق الذي أنشأها.",
      mediaId: "legacy-media-5-ar"
    },
    {
      dateLabel: "21 فبراير 2023 · تاريخ تجريبي",
      id: "accountability",
      label: "06 · رؤية الأداء",
      title: "شاهد التقدم في سياقه الصحيح",
      description:
        "اربط العمل اليومي بالمؤشرات والتقارير التي تساعد المديرين على فهم الحركة والضغط والمخاطر.",
      mediaId: "legacy-media-6-ar"
    },
    {
      dateLabel: "14 أكتوبر 2023 · تاريخ تجريبي",
      id: "shared-context",
      label: "07 · الملفات والسياق المشترك",
      title: "أبقِ الأدلة والتحديثات بجوار العمل",
      description:
        "احتفظ بالملفات والملاحظات والتحديثات التشغيلية قرب المسؤولية التي تشرحها ليبقى السياق حاضرًا في كل تسليم.",
      mediaId: "legacy-media-7-ar"
    },
    {
      dateLabel: "09 يونيو 2024 · تاريخ تجريبي",
      id: "decision-clarity",
      label: "08 · وضوح القرار",
      title: "حوّل الإشارات الحية إلى القرار التالي",
      description:
        "اجمع الحالة والأحمال والمعوقات والنتائج حتى يتخذ القادة قراراتهم دون إعادة بناء الصورة يدويًا.",
      mediaId: "legacy-media-8-ar"
    },
    {
      dateLabel: "26 أبريل 2025 · تاريخ تجريبي",
      id: "connected-operations",
      label: "09 · تشغيل مترابط",
      title: "حافظ على إيقاع تشغيلي مترابط",
      description: "وحّد المهام والاجتماعات والتقارير والمساءلة في نظام ينمو مع طريقة عمل المؤسسة.",
      mediaId: "legacy-media-9-ar"
    }
  ],
  title: "رحلة نحو تشغيل أكثر وضوحًا"
};

const desiredTimelineV5: PublicAboutExperienceWidgetState = {
  config: { presentation: { preset: "aboutOriginTimeline" } },
  contentEn: {
    description: "A Taskedin app workflow.",
    eyebrow: "THE TASKEDIN APP JOURNEY",
    steps: previousTimelineV4En.steps.map(({ id }, index) => ({
      id,
      mediaId: `desired-media-${index + 1}`,
      title: `New Taskedin milestone ${index + 1}`
    })),
    title: "How Taskedin connects work"
  },
  contentAr: {
    description: "رحلة عمل داخل تطبيق Taskedin.",
    eyebrow: "رحلة تطبيق Taskedin",
    steps: previousTimelineV4Ar.steps.map(({ id }, index) => ({
      id,
      mediaId: `desired-media-${index + 1}-ar`,
      title: `مرحلة Taskedin الجديدة ${index + 1}`
    })),
    title: "كيف يربط Taskedin العمل"
  },
  key: "how_it_works"
};

function withoutTimelineMedia(step: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(step).filter(([key]) => key !== "imageMediaId" && key !== "mediaId")
  );
}

describe("About timeline V4 seed migration", () => {
  it("upgrades the exact previous seven-step default without treating it as custom content", () => {
    const current = state("aboutOriginTimeline", previousTimelineEn, previousTimelineAr);
    current.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    const migrated = migratePublicAboutExperience(current, desiredTimeline);

    expect(migrated.changed).toBe(true);
    expect(migrated.contentEn.steps as Array<{ id: string }>).toHaveLength(9);
    expect(migrated.contentAr.steps as Array<{ dateLabel?: string }>).toHaveLength(9);
    expect(migrated.config.seedMigrations).toMatchObject({
      [publicAboutTimelineV4MigrationKey]: true
    });
  });

  it("preserves an edited seven-step timeline", () => {
    const custom = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineEn,
        steps: previousTimelineEn.steps.map((step, index) =>
          index === 0 ? { ...step, title: "Customer-authored milestone" } : step
        )
      },
      previousTimelineAr
    );
    custom.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    expect(migratePublicAboutExperience(custom, desiredTimeline)).toEqual({
      ...custom,
      changed: false
    });
  });

  it("preserves a customized timeline eyebrow", () => {
    const custom = state(
      "aboutOriginTimeline",
      { ...previousTimelineEn, eyebrow: "A customer-authored journey" },
      previousTimelineAr
    );
    custom.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    expect(migratePublicAboutExperience(custom, desiredTimeline)).toEqual({
      ...custom,
      changed: false
    });
  });

  it("preserves a provisional milestone date that predates the demo-date migration", () => {
    const custom = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineEn,
        steps: previousTimelineEn.steps.map((step, index) =>
          index === 0 ? { ...step, dateLabel: "Customer-authored date" } : step
        )
      },
      previousTimelineAr
    );
    custom.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    expect(migratePublicAboutExperience(custom, desiredTimeline)).toEqual({
      ...custom,
      changed: false
    });
  });

  it("does not mistake incomplete milestone copy for the previous default", () => {
    const custom = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineEn,
        steps: previousTimelineEn.steps.map((step, index) =>
          index === 0 ? { id: step.id, label: step.label, title: step.title } : step
        )
      },
      previousTimelineAr
    );
    custom.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    expect(migratePublicAboutExperience(custom, desiredTimeline)).toEqual({
      ...custom,
      changed: false
    });
  });
});

describe("About timeline V5 seed migration", () => {
  it("updates the exact V4 defaults to the Taskedin app journey and preserves selected media", () => {
    const current = state("aboutOriginTimeline", previousTimelineV4En, previousTimelineV4Ar);
    current.config.seedMigrations = {
      [publicAboutExperienceV2MigrationKey]: true,
      [publicAboutTimelineV4MigrationKey]: true
    };

    const migrated = migratePublicAboutExperience(current, desiredTimelineV5);

    expect(migrated.changed).toBe(true);
    expect(migrated.contentEn.eyebrow).toBe("THE TASKEDIN APP JOURNEY");
    expect(migrated.contentAr.eyebrow).toBe("رحلة تطبيق Taskedin");
    expect((migrated.contentEn.steps as Array<{ mediaId?: string }>)[0]?.mediaId).toBe(
      "legacy-media-1"
    );
    expect((migrated.contentAr.steps as Array<{ mediaId?: string }>)[0]?.mediaId).toBe(
      "legacy-media-1-ar"
    );
    expect(migrated.config.seedMigrations).toMatchObject({
      [publicAboutTimelineV5MigrationKey]: true
    });
  });

  it("preserves cleared timeline media in both locales", () => {
    const current = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineV4En,
        steps: previousTimelineV4En.steps.map((step, index) =>
          index === 0 ? withoutTimelineMedia(step) : step
        )
      },
      {
        ...previousTimelineV4Ar,
        steps: previousTimelineV4Ar.steps.map((step, index) =>
          index === 0 ? withoutTimelineMedia(step) : step
        )
      }
    );
    current.config.seedMigrations = {
      [publicAboutExperienceV2MigrationKey]: true,
      [publicAboutTimelineV4MigrationKey]: true
    };

    const migrated = migratePublicAboutExperience(current, desiredTimelineV5);
    const migratedEn = (migrated.contentEn.steps as Array<Record<string, unknown>>)[0];
    const migratedAr = (migrated.contentAr.steps as Array<Record<string, unknown>>)[0];

    expect(migrated.changed).toBe(true);
    expect(migratedEn).not.toHaveProperty("mediaId");
    expect(migratedEn).not.toHaveProperty("imageMediaId");
    expect(migratedAr).not.toHaveProperty("mediaId");
    expect(migratedAr).not.toHaveProperty("imageMediaId");
  });

  it("preserves alias-only timeline media in both locales", () => {
    const current = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineV4En,
        steps: previousTimelineV4En.steps.map((step, index) =>
          index === 0 ? { ...withoutTimelineMedia(step), imageMediaId: "editor-alias-en" } : step
        )
      },
      {
        ...previousTimelineV4Ar,
        steps: previousTimelineV4Ar.steps.map((step, index) =>
          index === 0 ? { ...withoutTimelineMedia(step), imageMediaId: "editor-alias-ar" } : step
        )
      }
    );
    current.config.seedMigrations = {
      [publicAboutExperienceV2MigrationKey]: true,
      [publicAboutTimelineV4MigrationKey]: true
    };

    const migrated = migratePublicAboutExperience(current, desiredTimelineV5);
    const migratedEn = (migrated.contentEn.steps as Array<Record<string, unknown>>)[0];
    const migratedAr = (migrated.contentAr.steps as Array<Record<string, unknown>>)[0];

    expect(migrated.changed).toBe(true);
    expect(migratedEn).toMatchObject({ imageMediaId: "editor-alias-en" });
    expect(migratedEn).not.toHaveProperty("mediaId");
    expect(migratedAr).toMatchObject({ imageMediaId: "editor-alias-ar" });
    expect(migratedAr).not.toHaveProperty("mediaId");
  });

  it("preserves edited V4 timeline copy", () => {
    const current = state(
      "aboutOriginTimeline",
      {
        ...previousTimelineV4En,
        steps: previousTimelineV4En.steps.map((step, index) =>
          index === 0 ? { ...step, title: "Customer-authored Taskedin milestone" } : step
        )
      },
      previousTimelineV4Ar
    );
    current.config.seedMigrations = {
      [publicAboutExperienceV2MigrationKey]: true,
      [publicAboutTimelineV4MigrationKey]: true
    };

    expect(migratePublicAboutExperience(current, desiredTimelineV5)).toEqual({
      ...current,
      changed: false
    });
  });

  it("is idempotent after the V5 marker is applied", () => {
    const current = state("aboutOriginTimeline", previousTimelineV4En, previousTimelineV4Ar);
    current.config.seedMigrations = {
      [publicAboutExperienceV2MigrationKey]: true,
      [publicAboutTimelineV4MigrationKey]: true
    };
    const migrated = migratePublicAboutExperience(current, desiredTimelineV5);

    expect(migratePublicAboutExperience(migrated, desiredTimelineV5)).toEqual({
      ...migrated,
      changed: false
    });
  });
});

describe("About experience copy V3 seed migration", () => {
  it("replaces the exact internal approval note without touching the result cards", () => {
    const desired = state(
      "aboutResults",
      {
        cards_grid: [{ id: "visible-ownership", title: "Ownership stays visible" }],
        description:
          "A clearer operating rhythm makes ownership, follow-up, context, and decisions easier to understand.",
        title: "The change teams can feel in daily work"
      },
      {
        cards_grid: [{ id: "visible-ownership", title: "تبقى المسؤولية واضحة" }],
        description:
          "يجعل الإيقاع التشغيلي الأوضح المسؤولية والمتابعة والسياق والقرارات أسهل في الفهم.",
        title: "تغيير تلمسه الفرق في العمل اليومي"
      }
    );
    const current = state(
      "aboutResults",
      {
        ...desired.contentEn,
        description:
          "Taskedin is designed to improve how work is understood and followed—without publishing unapproved numerical claims."
      },
      {
        ...desired.contentAr,
        description: "صُمم Taskedin لتحسين فهم العمل ومتابعته دون نشر مؤشرات رقمية غير معتمدة."
      }
    );
    current.config.seedMigrations = { [publicAboutExperienceV2MigrationKey]: true };

    const migrated = migratePublicAboutExperience(current, desired);

    expect(migrated.changed).toBe(true);
    expect(migrated.contentEn.description).toBe(desired.contentEn.description);
    expect(migrated.contentAr.description).toBe(desired.contentAr.description);
    expect(migrated.contentEn.cards_grid).toEqual(current.contentEn.cards_grid);
    expect(migrated.config.seedMigrations).toMatchObject({
      [publicAboutExperienceCopyV3MigrationKey]: true
    });
    expect(migratePublicAboutExperience(migrated, desired)).toEqual({
      ...migrated,
      changed: false
    });
  });

  it("preserves independently authored results copy", () => {
    const desired = state(
      "aboutResults",
      { description: "Desired seed copy" },
      { description: "النص الافتراضي الجديد" }
    );
    const custom = state(
      "aboutResults",
      { description: "Customer-authored description" },
      { description: "وصف كتبه العميل" }
    );

    expect(migratePublicAboutExperience(custom, desired)).toEqual({
      ...custom,
      changed: false
    });
  });
});
