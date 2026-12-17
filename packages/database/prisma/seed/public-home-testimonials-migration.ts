import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonValue = boolean | number | string | null | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type SupportedLanguage = "ar" | "en";
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeTestimonialsV1MigrationKey = "publicHomeTestimonialsV1";

const testimonialSeeds = [
  {
    id: "amal-operations",
    rating: "5.0",
    en: {
      name: "Amal Al-Khateeb",
      role: "Operations lead · Sample profile",
      title: "Daily work finally has one clear rhythm.",
      description:
        "Tasks, owners, and due dates stay together, so the team can move from planning to delivery without chasing updates."
    },
    ar: {
      name: "أمل الخطيب",
      role: "قائدة عمليات · ملف نموذجي",
      title: "أصبح للعمل اليومي إيقاع واحد وواضح.",
      description:
        "تجتمع المهام والمسؤوليات والمواعيد في مكان واحد، فينتقل الفريق من التخطيط إلى التنفيذ دون ملاحقة التحديثات."
    }
  },
  {
    id: "omar-product",
    rating: "4.9",
    en: {
      name: "Omar Hassan",
      role: "Product manager · Sample profile",
      title: "Arabic collaboration feels native, not added later.",
      description:
        "Our teams can review priorities, comments, and handoffs in the language that fits their work while keeping one shared context."
    },
    ar: {
      name: "عمر حسن",
      role: "مدير منتج · ملف نموذجي",
      title: "التعاون بالعربية يبدو أصيلًا وليس إضافة لاحقة.",
      description:
        "تراجع فرقنا الأولويات والتعليقات والتسليمات باللغة الأنسب لعملها مع الحفاظ على سياق مشترك واحد."
    }
  },
  {
    id: "nada-team",
    rating: "5.0",
    en: {
      name: "Nada Al-Sayed",
      role: "Team founder · Sample profile",
      title: "New teammates understand the workflow quickly.",
      description:
        "Clear boards, owners, and status cues make onboarding easier and reduce the amount of repeated process explanation."
    },
    ar: {
      name: "ندى السيد",
      role: "مؤسسة فريق · ملف نموذجي",
      title: "يفهم أعضاء الفريق الجدد سير العمل بسرعة.",
      description:
        "تجعل اللوحات الواضحة والمسؤوليات وحالات العمل التهيئة أسهل وتقلل الحاجة إلى شرح الإجراءات مرارًا."
    }
  },
  {
    id: "lina-projects",
    rating: "4.9",
    en: {
      name: "Lina Mansour",
      role: "Project lead · Sample profile",
      title: "Meeting decisions turn into visible follow-ups.",
      description:
        "Action items leave the meeting with an owner and deadline, helping every project keep its momentum between check-ins."
    },
    ar: {
      name: "لينا منصور",
      role: "قائدة مشروعات · ملف نموذجي",
      title: "تتحول قرارات الاجتماعات إلى متابعات واضحة.",
      description:
        "تخرج بنود العمل من الاجتماع بمسؤول وموعد، فيحافظ كل مشروع على زخمه بين اجتماعات المتابعة."
    }
  },
  {
    id: "karim-service",
    rating: "4.8",
    en: {
      name: "Karim Nassar",
      role: "Service manager · Sample profile",
      title: "Requests reach the right owner without delay.",
      description:
        "The team sees priority, ownership, and progress at a glance, which makes service handoffs calmer and more predictable."
    },
    ar: {
      name: "كريم نصار",
      role: "مدير خدمات · ملف نموذجي",
      title: "تصل الطلبات إلى المسؤول المناسب دون تأخير.",
      description:
        "يرى الفريق الأولوية والمسؤول والتقدم بسرعة، فتكون تسليمات الخدمة أكثر هدوءًا وقابلية للتوقع."
    }
  },
  {
    id: "salma-pmo",
    rating: "4.9",
    en: {
      name: "Salma Farid",
      role: "PMO analyst · Sample profile",
      title: "Reports now explain progress, not just activity.",
      description:
        "Live project signals make reviews more useful because leaders can spot blockers, workload, and next decisions in one view."
    },
    ar: {
      name: "سلمى فريد",
      role: "محللة مكتب مشروعات · ملف نموذجي",
      title: "أصبحت التقارير تشرح التقدم لا مجرد النشاط.",
      description:
        "تجعل مؤشرات المشروع المباشرة المراجعات أكثر فائدة لأن القادة يرون العوائق والأحمال والقرارات التالية في عرض واحد."
    }
  }
] as const;

const legacyNames = {
  en: ["Amal Al‑Khateeb", "Omar Hassan", "Nada Al‑Sayed"],
  ar: ["أمل الخطيب", "عمر حسن", "ندى السيد"]
} as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function presentationPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

export function buildPublicHomeTestimonials(language: SupportedLanguage): JsonObject[] {
  return testimonialSeeds.map((seed) => ({
    description: seed[language].description,
    id: seed.id,
    name: seed[language].name,
    rating: seed.rating,
    role: seed[language].role,
    title: seed[language].title
  }));
}

function hasRecognizedLegacyTestimonials(content: JsonObject, language: SupportedLanguage) {
  if (!Array.isArray(content.testimonials) || content.testimonials.length !== 3) return false;
  return content.testimonials.every(
    (candidate, index) => stringValue(objectValue(candidate).name) === legacyNames[language][index]
  );
}

function upgradeContent(content: JsonObject, language: SupportedLanguage) {
  if (!hasRecognizedLegacyTestimonials(content, language)) return content;
  const legacy =
    language === "ar"
      ? {
          eyebrow: "آراء تجريبية",
          title: "ماذا تقول نماذج العملاء المحلية",
          description: "محتوى عربي محلي مستقل ينتظر اعتماد أصحاب المحتوى قبل النشر."
        }
      : {
          eyebrow: "Testimonials",
          title: "What Our Clients Say",
          description:
            "Teams across the region trust Taskedin to manage work, collaborate in Arabic, and ship faster."
        };
  const desired =
    language === "ar"
      ? {
          eyebrow: "قصص فرق نموذجية",
          title: "كيف تعمل الفرق بوضوح أكبر",
          description:
            "ستة سيناريوهات عمل نموذجية توضح كيف تجمع Taskedin المهام والتعاون والتقارير في سياق واحد."
        }
      : {
          eyebrow: "Sample team stories",
          title: "How teams can work with more clarity",
          description:
            "Six representative workflows show how Taskedin brings tasks, collaboration, and reporting into one shared context."
        };
  return {
    ...content,
    ...(content.eyebrow === legacy.eyebrow ? { eyebrow: desired.eyebrow } : {}),
    ...(content.title === legacy.title ? { title: desired.title } : {}),
    ...(content.description === legacy.description ? { description: desired.description } : {}),
    testimonials: buildPublicHomeTestimonials(language)
  };
}

export function migratePublicHomeTestimonialsV1(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const migrations = objectValue(current.config.seedMigrations);
  const target =
    current.key === "cards_grid" && presentationPreset(current.config) === "testimonialCarousel";
  if (!target || migrations[publicHomeTestimonialsV1MigrationKey] === true) {
    return { ...current, changed: false };
  }

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      autoplay: typeof current.config.autoplay === "boolean" ? current.config.autoplay : false,
      autoplayIntervalMs:
        typeof current.config.autoplayIntervalMs === "number"
          ? current.config.autoplayIntervalMs
          : 6_000,
      loop: typeof current.config.loop === "boolean" ? current.config.loop : true,
      seedMigrations: { ...migrations, [publicHomeTestimonialsV1MigrationKey]: true }
    },
    contentAr: upgradeContent(current.contentAr, "ar"),
    contentEn: upgradeContent(current.contentEn, "en")
  };
}
