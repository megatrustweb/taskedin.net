import { logoShowcase } from "./public-home-logo-marquee-migration.ts";

type Language = "ar" | "en";
type Content = Record<string, unknown>;

export const heroAccents = [
  { id: "work", iconKey: "clipboard-list" },
  { id: "team", iconKey: "users" },
  { id: "insights", iconKey: "bar-chart-2" }
];

export function aboutStory(lang: Language) {
  const ar = lang === "ar";
  return {
    eyebrow: ar ? "أول مشروع لك" : "YOUR FIRST PROJECT",
    title: ar ? "من اجتماع البداية إلى أول تسليم" : "From kickoff to your first delivery",
    description: ar
      ? "جرّب Taskedin مع فريقك في مشروع صغير. خذ قرارًا من اجتماع البداية وحوّله إلى مهمة يمكنكم متابعة تنفيذها معًا."
      : "Try Taskedin with your team on a small project. Pick one decision from your kickoff meeting and turn it into a task everyone can follow.",
    bullets: [
      {
        id: "goal",
        iconKey: "target",
        label: ar ? "نتيجة محددة يتفق عليها الفريق" : "A clear outcome the team agrees on"
      },
      {
        id: "owner",
        iconKey: "users",
        label: ar ? "مسؤول وموعد تسليم لكل مهمة" : "An owner and a deadline for each task"
      },
      {
        id: "review",
        iconKey: "bar-chart-2",
        label: ar ? "مكان واحد لمراجعة التقدم" : "One place to review progress"
      }
    ],
    steps: [
      {
        id: "capture",
        label: ar ? "دوّن القرار" : "Capture the decision",
        description: ar
          ? "سجّل ما اتفقتم عليه في محضر الاجتماع وأرفق الملفات التي يحتاجها الفريق."
          : "Record the agreement in the meeting notes and attach the files your team needs."
      },
      {
        id: "assign",
        label: ar ? "وزّع العمل" : "Assign the work",
        description: ar
          ? "حوّل القرار إلى مهمة وحدّد المسؤول عنها وأولويتها وموعد تسليمها."
          : "Turn the decision into a task. Set an owner, a priority and a due date."
      },
      {
        id: "breakdown",
        label: ar ? "قسّم التنفيذ إلى خطوات" : "Break the task into steps",
        description: ar
          ? "أضف قائمة تحقق توضّح الخطوات المطلوبة قبل تسليم العمل."
          : "Add a checklist so the team knows what needs to be finished before handoff."
      },
      {
        id: "share-progress",
        label: ar ? "شارك آخر المستجدات" : "Post a progress update",
        description: ar
          ? "أرفق النسخة الأخيرة بالمهمة واطلب من زميلك مراجعتها في التعليقات."
          : "Attach the latest version to the task and ask a teammate to review it in the comments."
      },
      {
        id: "review",
        label: ar ? "راجع التسليم" : "Review the delivery",
        description: ar
          ? "راجع تحديثات المهمة مع فريقك وناقش أي عائق قبل إغلاقها."
          : "Check the task updates with your team and resolve any blockers before closing it."
      }
    ]
  };
}

export function aboutResults(lang: Language) {
  const ar = lang === "ar";
  return {
    eyebrow: ar ? "مؤشرات المشروع" : "PROJECT METRICS",
    title: ar
      ? "ما الذي يحتاج إلى انتباهك هذا الأسبوع؟"
      : "Where does your project need attention this week?",
    description: ar
      ? "راجع هذه المؤشرات في Taskedin قبل توزيع العمل على الفريق. ابدأ بالمهام المتأخرة ثم راجع ما تبقّى من وقت لكل زميل."
      : "Before assigning more work in Taskedin, check what is overdue and who still has time to help.",
    cards_grid: [
      {
        id: "visible-ownership",
        value: "01",
        title: ar ? "المهام المتأخرة" : "Overdue tasks",
        description: ar
          ? "رتّب المهام حسب موعد التسليم وراجع مع المسؤول عن كل مهمة ما يؤخرها."
          : "Sort by due date and ask each owner what is holding up delivery."
      },
      {
        id: "decisions",
        value: "02",
        title: ar ? "قرارات تنتظر التنفيذ" : "Meeting follow-ups",
        description: ar
          ? "راجع محاضر الاجتماعات وحدّد القرارات التي لا تزال بحاجة إلى مسؤول أو موعد."
          : "Check the minutes for decisions that still need an owner or a deadline."
      },
      {
        id: "blockers",
        value: "03",
        title: ar ? "عبء العمل" : "Workload",
        description: ar
          ? "قارن المهام المسندة لأعضاء الفريق وانقل بعض العمل لمن لديه وقت متاح."
          : "Compare assignments across the team and move work to someone with time available."
      },
      {
        id: "progress",
        value: "04",
        title: ar ? "تقدّم المشروع" : "Project progress",
        description: ar
          ? "قارن ما اكتمل بما تبقّى، ثم حدّد المهام التي يجب إنجازها قبل التسليم التالي."
          : "Compare completed tasks with the work left before your next milestone."
      }
    ]
  };
}

export function aboutBrands(lang: Language) {
  const ar = lang === "ar";
  return {
    eyebrow: ar ? "مساحات عمل تجريبية" : "SAMPLE WORKSPACES",
    title: ar ? "لكل فريق مساحة تعكس هويته" : "A workspace for every team",
    description: ar
      ? "تعرّف على أمثلة توضيحية لكيفية تنظيم فرق مختلفة للعمل اليومي في Taskedin."
      : "See how different teams could organize their daily work in these sample Taskedin workspaces.",
    workspaceExamples: [
      {
        id: "product",
        iconKey: "layers",
        label: ar ? "تطوير المنتجات" : "Product development",
        description: ar
          ? "يرتّب فريق مختبرات فيرا طلبات التحسين حسب الأولوية ويحدّد مسؤولًا عن كل إصدار."
          : "Veyra Labs prioritizes feature requests and assigns an owner to each release."
      },
      {
        id: "operations",
        iconKey: "clipboard-list",
        label: ar ? "تشغيل الفروع" : "Branch operations",
        description: ar
          ? "يجمع فريق نورا فلو ملاحظات الفروع في قائمة واحدة ويتابع طلبات الصيانة حتى إغلاقها."
          : "NouraFlow collects branch updates in one list and tracks maintenance requests through to completion."
      },
      {
        id: "delivery",
        iconKey: "calendar-check",
        label: ar ? "تسليم المشاريع" : "Project delivery",
        description: ar
          ? "يربط فريق قنطرة ووركس قرارات الاجتماعات بمهام محددة ويُراجع مواعيد التسليم مع الفريق."
          : "Qantara Works turns meeting decisions into tasks and reviews delivery dates with the team."
      }
    ],
    logos: logoShowcase.map(({ id, iconKey, tone, ...labels }) => ({
      id,
      iconKey,
      tone,
      label: labels[lang]
    }))
  };
}

export function aboutBadges(lang: Language) {
  const ar = lang === "ar";
  return [
    { id: "tasks", iconKey: "check-square", label: ar ? "إدارة المهام" : "Task management" },
    {
      id: "meetings",
      iconKey: "calendar-check",
      label: ar ? "متابعة الاجتماعات" : "Meeting follow-up"
    },
    { id: "reports", iconKey: "bar-chart-2", label: ar ? "تقارير الفريق" : "Team reports" }
  ];
}

export function aboutCapabilities(
  lang: Language,
  initial: Content[],
  mediaFor: (...roles: string[]) => string
) {
  const ar = lang === "ar";
  const extras = [
    {
      id: "team-messaging",
      mediaId: mediaFor("home-showcase-card-2"),
      tone: "blue",
      title: ar ? "محادثات الفريق" : "Team Messaging",
      heading: ar ? "ناقش التفاصيل مع زملائك" : "Discuss work with your team",
      description: ar
        ? "شارك المستندات والتحديثات في المحادثة مع الأشخاص المعنيين بالعمل."
        : "Share files and updates in a conversation with the people doing the work."
    },
    {
      id: "calendar-planning",
      mediaId: mediaFor("home-showcase-card-7"),
      tone: "rose",
      title: ar ? "تقويم الفريق" : "Team Calendar",
      heading: ar ? "خطط للأسبوع مع فريقك" : "Plan your week together",
      description: ar
        ? "راجع مواعيد الاجتماعات والتسليمات قبل تحديد موعد المهمة التالية."
        : "Review meetings and deadlines before scheduling your team’s next assignment."
    },
    {
      id: "team-performance",
      mediaId: mediaFor("home-showcase-card-5"),
      tone: "cyan",
      title: ar ? "أداء الفريق" : "Team Performance",
      heading: ar ? "تابع التقدم نحو الأهداف" : "Check progress against goals",
      description: ar
        ? "راجع مؤشرات الأداء مع زملائك وحدد أين يحتاج الفريق إلى دعم إضافي."
        : "Review performance indicators together and see where the team could use more support."
    }
  ];
  const cards = [...initial, ...extras.filter(({ id }) => !initial.some((card) => card.id === id))];
  return {
    title: ar ? "أدوات مترابطة لكل مرحلة من العمل" : "One platform for how teams actually work",
    cards_grid: cards.map((card) => ({ ctaLabel: ar ? "اعرف المزيد" : "Learn more", ...card }))
  };
}
