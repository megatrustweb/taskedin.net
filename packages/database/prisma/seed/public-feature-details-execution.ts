import {
  definePublicFeatureDetailSeed,
  featureText as t,
  type PublicFeatureDetailSeed
} from "./public-feature-detail-types.ts";

export const publicFeatureExecutionSeeds = [
  definePublicFeatureDetailSeed({
    key: "project-task-management",
    titleEn: "Task & Project Management",
    titleAr: "إدارة المهام والمشاريع",
    categoryKey: "task-management",
    iconKey: "check-square",
    summaryEn:
      "Plan projects, assign accountable owners, set priorities and statuses, and keep delivery visible from first request to completion.",
    summaryAr:
      "خطط للمشاريع وأسند المسؤوليات وحدد الأولويات والحالات، مع رؤية واضحة للتسليم من أول طلب حتى الإنجاز.",
    heroTitle: t(
      "Turn every plan into <highlight>accountable delivery</highlight>",
      "حوّل كل خطة إلى <highlight>تسليم واضح المسؤولية</highlight>"
    ),
    heroDescription: t(
      "Keep projects, tasks, owners, priorities, due dates, and progress connected in one dependable workflow.",
      "اجمع المشاريع والمهام والمسؤولين والأولويات والمواعيد والتقدم في سير عمل واحد موثوق."
    ),
    challengeTitle: t("Where project delivery loses clarity", "أين يفقد تسليم المشاريع وضوحه"),
    processTitle: t(
      "From project brief to delivered result",
      "من موجز المشروع إلى النتيجة المسلّمة"
    ),
    benefitsTitle: t(
      "What changes when every task has context",
      "ما الذي يتغير عندما تمتلك كل مهمة سياقًا"
    ),
    teamTitle: t("One operating rhythm for every contributor", "إيقاع عمل واحد لكل مساهم"),
    mediaTitle: t("See project execution in action", "شاهد تنفيذ المشاريع عمليًا"),
    ctaTitle: t("Ready to make delivery predictable?", "هل أنت مستعد لجعل التسليم قابلًا للتوقع؟"),
    problems: [
      t("Unclear ownership", "مسؤوليات غير واضحة"),
      t("Competing priorities", "أولويات متنافسة"),
      t("Hidden project status", "حالة مشروع غير ظاهرة"),
      t("Missed due dates", "مواعيد تسليم فائتة"),
      t("Scattered project context", "سياق مشروع مشتت")
    ],
    steps: [
      t("Create the project", "أنشئ المشروع"),
      t("Break work into tasks", "قسّم العمل إلى مهام"),
      t("Assign owners and priority", "أسند المسؤولين والأولوية"),
      t("Track status and blockers", "تابع الحالة والعوائق"),
      t("Review and close delivery", "راجع التسليم وأغلقه")
    ],
    benefits: [
      t("Clear responsibility", "مسؤولية واضحة"),
      t("Visible priorities", "أولويات ظاهرة"),
      t("Current project health", "حالة مشروع محدثة"),
      t("Fewer missed handoffs", "عمليات تسليم أقل فقدًا"),
      t("Traceable decisions", "قرارات قابلة للتتبع"),
      t("More reliable delivery", "تسليم أكثر موثوقية")
    ],
    teamUseCases: [
      t("Project managers", "مديرو المشاريع"),
      t("Team leads", "قادة الفرق"),
      t("Operations teams", "فرق العمليات"),
      t("Client delivery teams", "فرق تسليم العملاء"),
      t("Product teams", "فرق المنتجات"),
      t("Executive sponsors", "الرعاة التنفيذيون")
    ],
    mediaItems: [
      t("Project overview", "نظرة عامة على المشروع"),
      t("Task ownership board", "لوحة مسؤولية المهام"),
      t("Delivery status view", "عرض حالة التسليم")
    ],
    relatedFeatureKeys: [
      "task-checklists-recurring-tasks",
      "goals-responsibilities",
      "workload-view",
      "detailed-reports"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "task-checklists-recurring-tasks",
    titleEn: "Checklists & Recurring Work",
    titleAr: "قوائم التحقق والعمل المتكرر",
    categoryKey: "task-management",
    iconKey: "clipboard-list",
    summaryEn:
      "Define the steps that make work complete, schedule repeat routines, and keep recurring responsibilities consistent.",
    summaryAr:
      "حدّد خطوات اكتمال العمل وجدول الإجراءات المتكررة وحافظ على اتساق المسؤوليات الدورية.",
    heroTitle: t(
      "Make repeat work <highlight>consistent by design</highlight>",
      "اجعل العمل المتكرر <highlight>متسقًا بحكم التصميم</highlight>"
    ),
    heroDescription: t(
      "Turn definitions of done and repeat schedules into practical routines that teams can complete with confidence.",
      "حوّل معايير الإنجاز والجداول المتكررة إلى إجراءات عملية ينفذها الفريق بثقة."
    ),
    challengeTitle: t("Why routine work becomes unreliable", "لماذا يصبح العمل الروتيني غير موثوق"),
    processTitle: t("Build a routine the team can repeat", "ابنِ إجراءً يستطيع الفريق تكراره"),
    benefitsTitle: t("Consistency without constant reminders", "اتساق دون تذكيرات مستمرة"),
    teamTitle: t("Repeatable work for every operating team", "عمل قابل للتكرار لكل فريق تشغيلي"),
    mediaTitle: t("See repeat workflows in action", "شاهد مسارات العمل المتكررة عمليًا"),
    ctaTitle: t("Ready to standardize repeat work?", "هل أنت مستعد لتوحيد العمل المتكرر؟"),
    problems: [
      t("Undefined completion criteria", "معايير إنجاز غير محددة"),
      t("Forgotten routine tasks", "مهام روتينية منسية"),
      t("Inconsistent execution", "تنفيذ غير متسق"),
      t("Manual schedule tracking", "متابعة يدوية للجداول"),
      t("Missing quality checks", "فحوص جودة مفقودة")
    ],
    steps: [
      t("Define the routine", "حدّد الإجراء"),
      t("Add checklist steps", "أضف خطوات التحقق"),
      t("Choose the repeat schedule", "اختر جدول التكرار"),
      t("Assign each occurrence", "أسند كل تكرار"),
      t("Review completion quality", "راجع جودة الإنجاز")
    ],
    benefits: [
      t("Shared definition of done", "تعريف مشترك للإنجاز"),
      t("Reliable repeat schedules", "جداول تكرار موثوقة"),
      t("Fewer skipped steps", "خطوات فائتة أقل"),
      t("Consistent service quality", "جودة خدمة متسقة"),
      t("Visible routine ownership", "مسؤولية واضحة للإجراءات"),
      t("Simpler operational reviews", "مراجعات تشغيلية أبسط")
    ],
    teamUseCases: [
      t("Operations coordinators", "منسقو العمليات"),
      t("Quality teams", "فرق الجودة"),
      t("Finance operations", "عمليات المالية"),
      t("People operations", "عمليات الموارد البشرية"),
      t("Customer success teams", "فرق نجاح العملاء"),
      t("Facilities teams", "فرق المرافق")
    ],
    mediaItems: [
      t("Checklist builder", "منشئ قائمة التحقق"),
      t("Recurring schedule", "جدول التكرار"),
      t("Routine completion history", "سجل إنجاز الإجراءات")
    ],
    relatedFeatureKeys: [
      "project-task-management",
      "goals-responsibilities",
      "time-tracking",
      "meetings-decisions"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "goals-responsibilities",
    titleEn: "Goals & Responsibilities",
    titleAr: "الأهداف والمسؤوليات",
    categoryKey: "task-management",
    iconKey: "target",
    summaryEn:
      "Connect measurable outcomes to named owners, review progress consistently, and strengthen accountability across the team.",
    summaryAr:
      "اربط النتائج القابلة للقياس بمسؤولين محددين وراجع التقدم باستمرار وعزّز المساءلة عبر الفريق.",
    heroTitle: t(
      "Connect every goal to <highlight>real ownership</highlight>",
      "اربط كل هدف <highlight>بمسؤولية فعلية</highlight>"
    ),
    heroDescription: t(
      "Give outcomes a clear measure, owner, review rhythm, and evidence of progress instead of leaving accountability implied.",
      "امنح النتائج مقياسًا ومسؤولًا وإيقاع مراجعة ودليل تقدم واضحًا بدل ترك المساءلة ضمنية."
    ),
    challengeTitle: t(
      "Why goals fail to guide daily work",
      "لماذا تفشل الأهداف في توجيه العمل اليومي"
    ),
    processTitle: t(
      "Move from outcome to accountable action",
      "انتقل من النتيجة إلى العمل المسؤول"
    ),
    benefitsTitle: t("Goals teams can actually manage", "أهداف يستطيع الفريق إدارتها فعليًا"),
    teamTitle: t("Shared accountability across every level", "مساءلة مشتركة عبر كل المستويات"),
    mediaTitle: t("See goals and ownership together", "شاهد الأهداف والمسؤولية معًا"),
    ctaTitle: t(
      "Ready to turn goals into owned outcomes?",
      "هل أنت مستعد لتحويل الأهداف إلى نتائج مملوكة؟"
    ),
    problems: [
      t("Vague outcomes", "نتائج مبهمة"),
      t("Unnamed responsibility", "مسؤولية بلا اسم"),
      t("Irregular progress reviews", "مراجعات تقدم غير منتظمة"),
      t("Disconnected daily work", "عمل يومي منفصل عن الأهداف"),
      t("Weak accountability evidence", "أدلة مساءلة ضعيفة")
    ],
    steps: [
      t("Define the measurable outcome", "حدّد النتيجة القابلة للقياس"),
      t("Name the responsible owner", "عيّن المسؤول بالاسم"),
      t("Connect supporting work", "اربط العمل الداعم"),
      t("Review progress on schedule", "راجع التقدم وفق الجدول"),
      t("Record the final outcome", "سجّل النتيجة النهائية")
    ],
    benefits: [
      t("Measurable direction", "اتجاه قابل للقياس"),
      t("Named accountability", "مساءلة محددة بالاسم"),
      t("Visible progress", "تقدم ظاهر"),
      t("Aligned daily priorities", "أولويات يومية متوافقة"),
      t("Stronger review conversations", "حوارات مراجعة أقوى"),
      t("Documented outcomes", "نتائج موثقة")
    ],
    teamUseCases: [
      t("Executive leadership", "القيادة التنفيذية"),
      t("Department heads", "رؤساء الإدارات"),
      t("Team managers", "مديرو الفرق"),
      t("Project owners", "مسؤولو المشاريع"),
      t("People operations", "عمليات الموارد البشرية"),
      t("Individual contributors", "المساهمون الأفراد")
    ],
    mediaItems: [
      t("Goal overview", "نظرة عامة على الأهداف"),
      t("Responsibility map", "خريطة المسؤوليات"),
      t("Progress review history", "سجل مراجعة التقدم")
    ],
    relatedFeatureKeys: [
      "project-task-management",
      "team-performance-tracking",
      "detailed-reports",
      "roles-permissions"
    ]
  })
] as const satisfies readonly PublicFeatureDetailSeed[];
