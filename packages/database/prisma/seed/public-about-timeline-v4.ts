type JsonObject = Record<string, unknown>;

const previousTimelineV4 = {
  en: {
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
          "Gather tasks, owners, deadlines, and updates in one operational space so the team can see what needs attention."
      },
      {
        dateLabel: "07 SEP 2020 · DEMO DATE",
        id: "arabic-foundation",
        label: "02 · ARABIC-FIRST FOUNDATION",
        title: "Make the workspace feel native",
        description:
          "Support independently managed Arabic and English experiences for teams that operate across both languages."
      },
      {
        dateLabel: "24 MAR 2021 · DEMO DATE",
        id: "structured-work",
        label: "03 · TASKS & OWNERSHIP",
        title: "Give every responsibility a clear owner",
        description:
          "Structure priorities, dependencies, due dates, and progress so everyday execution stays understandable."
      },
      {
        dateLabel: "12 NOV 2021 · DEMO DATE",
        id: "project-visibility",
        label: "04 · PROJECTS & WORKSPACES",
        title: "Organize projects without losing the daily view",
        description:
          "Group related work into practical projects and workspaces while keeping owners, status, and dependencies easy to scan."
      },
      {
        dateLabel: "05 JUL 2022 · DEMO DATE",
        id: "meeting-action",
        label: "05 · MEETINGS TO ACTION",
        title: "Carry decisions into accountable follow-up",
        description:
          "Document meeting outcomes, assign next steps, and keep actions connected to the context that created them."
      },
      {
        dateLabel: "21 FEB 2023 · DEMO DATE",
        id: "accountability",
        label: "06 · PERFORMANCE VISIBILITY",
        title: "See progress with the right context",
        description:
          "Connect daily work to indicators and reports that help managers understand movement, pressure, and risk."
      },
      {
        dateLabel: "14 OCT 2023 · DEMO DATE",
        id: "shared-context",
        label: "07 · FILES & SHARED CONTEXT",
        title: "Keep evidence and updates beside the work",
        description:
          "Keep files, notes, and operational updates close to the responsibility they explain so context survives every handoff."
      },
      {
        dateLabel: "09 JUN 2024 · DEMO DATE",
        id: "decision-clarity",
        label: "08 · DECISION CLARITY",
        title: "Turn live signals into the next decision",
        description:
          "Bring status, workload, blockers, and outcomes together so leaders can act without rebuilding the picture manually."
      },
      {
        dateLabel: "26 APR 2025 · DEMO DATE",
        id: "connected-operations",
        label: "09 · CONNECTED OPERATIONS",
        title: "Keep the operating rhythm connected",
        description:
          "Unify tasks, meetings, reporting, and accountability in a system that can grow with the way the organization works."
      }
    ],
    title: "A journey toward clearer operations"
  },
  ar: {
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
          "اجمع المهام والمسؤولين والمواعيد والتحديثات في مساحة تشغيلية واحدة ليعرف الفريق ما يحتاج إلى الانتباه."
      },
      {
        dateLabel: "07 سبتمبر 2020 · تاريخ تجريبي",
        id: "arabic-foundation",
        label: "02 · أساس عربي أولاً",
        title: "اجعل مساحة العمل أقرب إلى الفريق",
        description:
          "ادعم تجربتين عربية وإنجليزية تُدار كل منهما بصورة مستقلة للفرق التي تعمل باللغتين."
      },
      {
        dateLabel: "24 مارس 2021 · تاريخ تجريبي",
        id: "structured-work",
        label: "03 · المهام والمسؤوليات",
        title: "امنح كل مسؤولية صاحبًا واضحًا",
        description: "نظّم الأولويات والاعتماديات والمواعيد والتقدم ليبقى التنفيذ اليومي مفهومًا."
      },
      {
        dateLabel: "12 نوفمبر 2021 · تاريخ تجريبي",
        id: "project-visibility",
        label: "04 · المشاريع ومساحات العمل",
        title: "نظّم المشاريع دون فقدان الرؤية اليومية",
        description:
          "اجمع الأعمال المرتبطة ضمن مشاريع ومساحات عملية مع إبقاء المسؤولين والحالة والاعتماديات سهلة القراءة."
      },
      {
        dateLabel: "05 يوليو 2022 · تاريخ تجريبي",
        id: "meeting-action",
        label: "05 · من الاجتماعات إلى التنفيذ",
        title: "حوّل القرارات إلى متابعة مسؤولة",
        description:
          "وثّق نتائج الاجتماعات وأسند الخطوات التالية واحتفظ بالإجراءات مرتبطة بالسياق الذي أنشأها."
      },
      {
        dateLabel: "21 فبراير 2023 · تاريخ تجريبي",
        id: "accountability",
        label: "06 · رؤية الأداء",
        title: "شاهد التقدم في سياقه الصحيح",
        description:
          "اربط العمل اليومي بالمؤشرات والتقارير التي تساعد المديرين على فهم الحركة والضغط والمخاطر."
      },
      {
        dateLabel: "14 أكتوبر 2023 · تاريخ تجريبي",
        id: "shared-context",
        label: "07 · الملفات والسياق المشترك",
        title: "أبقِ الأدلة والتحديثات بجوار العمل",
        description:
          "احتفظ بالملفات والملاحظات والتحديثات التشغيلية قرب المسؤولية التي تشرحها ليبقى السياق حاضرًا في كل تسليم."
      },
      {
        dateLabel: "09 يونيو 2024 · تاريخ تجريبي",
        id: "decision-clarity",
        label: "08 · وضوح القرار",
        title: "حوّل الإشارات الحية إلى القرار التالي",
        description:
          "اجمع الحالة والأحمال والمعوقات والنتائج حتى يتخذ القادة قراراتهم دون إعادة بناء الصورة يدويًا."
      },
      {
        dateLabel: "26 أبريل 2025 · تاريخ تجريبي",
        id: "connected-operations",
        label: "09 · تشغيل مترابط",
        title: "حافظ على إيقاع تشغيلي مترابط",
        description:
          "وحّد المهام والاجتماعات والتقارير والمساءلة في نظام ينمو مع طريقة عمل المؤسسة."
      }
    ],
    title: "رحلة نحو تشغيل أكثر وضوحًا"
  }
} as const;

function objectFrom(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

export function timelineV4ContentMatches(content: JsonObject, language: "ar" | "en") {
  const previous = previousTimelineV4[language];
  const steps = Array.isArray(content.steps) ? content.steps : [];
  const contentKeys = new Set(["description", "eyebrow", "steps", "title"]);
  const stepKeys = new Set([
    "dateLabel",
    "description",
    "id",
    "imageMediaId",
    "label",
    "mediaId",
    "title"
  ]);

  return (
    Object.keys(content).every((key) => contentKeys.has(key)) &&
    content.eyebrow === previous.eyebrow &&
    content.title === previous.title &&
    content.description === previous.description &&
    steps.length === previous.steps.length &&
    steps.every((step, index) => {
      const item = objectFrom(step);
      const expected = previous.steps[index];
      return (
        Boolean(expected) &&
        Object.keys(item).every((key) => stepKeys.has(key)) &&
        item.id === expected?.id &&
        item.dateLabel === expected?.dateLabel &&
        item.label === expected?.label &&
        item.title === expected?.title &&
        item.description === expected?.description
      );
    })
  );
}
