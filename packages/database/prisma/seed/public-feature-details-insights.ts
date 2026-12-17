import {
  definePublicFeatureDetailSeed,
  featureText as t,
  type PublicFeatureDetailSeed
} from "./public-feature-detail-types.ts";

export const publicFeatureInsightsSeeds = [
  definePublicFeatureDetailSeed({
    key: "workload-view",
    titleEn: "Workload & Capacity Planning",
    titleAr: "تخطيط أعباء العمل والطاقة الاستيعابية",
    categoryKey: "team-performance",
    iconKey: "users",
    summaryEn:
      "See allocation, capacity, and imbalance early so managers can replan work before delivery risk grows.",
    summaryAr:
      "شاهد التوزيع والطاقة والاختلال مبكرًا ليعيد المديرون التخطيط قبل أن تتفاقم مخاطر التسليم.",
    heroTitle: t(
      "Balance commitments with <highlight>real capacity</highlight>",
      "وازن الالتزامات مع <highlight>الطاقة الفعلية</highlight>"
    ),
    heroDescription: t(
      "Understand who is overloaded, who has room, and which delivery dates need a practical adjustment.",
      "افهم من يتحمل عبئًا زائدًا ومن لديه مساحة وأي مواعيد تسليم تحتاج إلى تعديل عملي."
    ),
    challengeTitle: t("Where workload imbalance creates risk", "أين يصنع اختلال عبء العمل المخاطر"),
    processTitle: t(
      "Plan capacity before work becomes urgent",
      "خطط للطاقة قبل أن يصبح العمل عاجلًا"
    ),
    benefitsTitle: t(
      "Healthier allocation and steadier delivery",
      "توزيع أفضل وتسليم أكثر استقرارًا"
    ),
    teamTitle: t("Capacity decisions for every delivery team", "قرارات طاقة لكل فريق تسليم"),
    mediaTitle: t("See workload planning in action", "شاهد تخطيط عبء العمل عمليًا"),
    ctaTitle: t("Ready to plan around real capacity?", "هل أنت مستعد للتخطيط وفق الطاقة الفعلية؟"),
    problems: [
      t("Hidden overload", "ضغط زائد غير ظاهر"),
      t("Uneven task allocation", "توزيع غير متوازن للمهام"),
      t("Unrealistic commitments", "التزامات غير واقعية"),
      t("Late replanning", "إعادة تخطيط متأخرة"),
      t("Unseen delivery risk", "مخاطر تسليم غير مرئية")
    ],
    steps: [
      t("Review active assignments", "راجع الإسنادات النشطة"),
      t("Compare available capacity", "قارن الطاقة المتاحة"),
      t("Identify imbalance", "حدّد الاختلال"),
      t("Reassign or reschedule", "أعد الإسناد أو الجدولة"),
      t("Monitor delivery risk", "راقب مخاطر التسليم")
    ],
    benefits: [
      t("Visible allocation", "توزيع ظاهر"),
      t("Earlier overload signals", "إشارات ضغط مبكرة"),
      t("Fairer work distribution", "توزيع عمل أكثر عدلًا"),
      t("Practical replanning", "إعادة تخطيط عملية"),
      t("Protected delivery dates", "مواعيد تسليم محمية"),
      t("Sustainable team pace", "وتيرة فريق مستدامة")
    ],
    teamUseCases: [
      t("Resource managers", "مديرو الموارد"),
      t("Project managers", "مديرو المشاريع"),
      t("Service delivery teams", "فرق تسليم الخدمات"),
      t("Agency teams", "فرق الوكالات"),
      t("Department leaders", "قادة الإدارات"),
      t("Portfolio owners", "مسؤولو المحافظ")
    ],
    mediaItems: [
      t("Team workload view", "عرض عبء عمل الفريق"),
      t("Capacity comparison", "مقارنة الطاقة"),
      t("Replanning overview", "نظرة عامة لإعادة التخطيط")
    ],
    relatedFeatureKeys: [
      "project-task-management",
      "time-tracking",
      "team-performance-tracking",
      "detailed-reports"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "time-tracking",
    titleEn: "Time Tracking",
    titleAr: "تتبع الوقت",
    categoryKey: "task-management",
    iconKey: "activity",
    summaryEn:
      "Record time against tasks, compare estimates with actual effort, and use history to improve capacity and reporting.",
    summaryAr:
      "سجّل الوقت على المهام وقارن التقديرات بالجهد الفعلي واستخدم السجل لتحسين الطاقة والتقارير.",
    heroTitle: t(
      "Understand where <highlight>working time goes</highlight>",
      "افهم أين يذهب <highlight>وقت العمل</highlight>"
    ),
    heroDescription: t(
      "Connect recorded time to the task, project, estimate, and delivery history that give every hour meaning.",
      "اربط الوقت المسجل بالمهمة والمشروع والتقدير وسجل التسليم الذي يمنح كل ساعة معناها."
    ),
    challengeTitle: t("Why effort stays difficult to explain", "لماذا يبقى تفسير الجهد صعبًا"),
    processTitle: t("Turn task time into useful evidence", "حوّل وقت المهام إلى دليل مفيد"),
    benefitsTitle: t("Better estimates from actual history", "تقديرات أفضل من السجل الفعلي"),
    teamTitle: t("Time insight for planning and delivery", "رؤية للوقت من أجل التخطيط والتسليم"),
    mediaTitle: t("See time records in context", "شاهد سجلات الوقت ضمن سياقها"),
    ctaTitle: t("Ready to make effort measurable?", "هل أنت مستعد لجعل الجهد قابلًا للقياس؟"),
    problems: [
      t("Unrecorded task effort", "جهد مهام غير مسجل"),
      t("Weak estimates", "تقديرات ضعيفة"),
      t("No actual-versus-plan view", "غياب مقارنة الفعلي بالمخطط"),
      t("Unclear capacity history", "سجل طاقة غير واضح"),
      t("Manual time reporting", "تقارير وقت يدوية")
    ],
    steps: [
      t("Select the task", "اختر المهمة"),
      t("Record focused time", "سجّل وقت العمل"),
      t("Review the time entry", "راجع سجل الوقت"),
      t("Compare estimate and actual", "قارن التقدير بالفعلي"),
      t("Use history in planning", "استخدم السجل في التخطيط")
    ],
    benefits: [
      t("Task-level time context", "سياق وقت على مستوى المهمة"),
      t("Stronger future estimates", "تقديرات مستقبلية أقوى"),
      t("Visible delivery effort", "جهد تسليم ظاهر"),
      t("Useful capacity history", "سجل طاقة مفيد"),
      t("Simpler time reports", "تقارير وقت أبسط"),
      t("Evidence-based planning", "تخطيط قائم على الأدلة")
    ],
    teamUseCases: [
      t("Professional services", "الخدمات المهنية"),
      t("Project teams", "فرق المشاريع"),
      t("Agency delivery", "تسليم الوكالات"),
      t("Operations teams", "فرق العمليات"),
      t("Finance reviewers", "مراجعو المالية"),
      t("Capacity planners", "مخططو الطاقة")
    ],
    mediaItems: [
      t("Task time entry", "إدخال وقت المهمة"),
      t("Estimate comparison", "مقارنة التقدير"),
      t("Time history report", "تقرير سجل الوقت")
    ],
    relatedFeatureKeys: [
      "project-task-management",
      "workload-view",
      "detailed-reports",
      "team-performance-tracking"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "detailed-reports",
    titleEn: "Dashboards & Detailed Reports",
    titleAr: "لوحات المتابعة والتقارير التفصيلية",
    categoryKey: "reports-dashboards",
    iconKey: "bar-chart-2",
    summaryEn:
      "Track completion, output, project health, and filtered trends so teams can make decisions from shared evidence.",
    summaryAr:
      "تابع الإنجاز والمخرجات وحالة المشاريع والاتجاهات المصفاة لتتخذ الفرق قراراتها من أدلة مشتركة.",
    heroTitle: t(
      "See the evidence behind <highlight>every decision</highlight>",
      "شاهد الأدلة وراء <highlight>كل قرار</highlight>"
    ),
    heroDescription: t(
      "Bring completion, output, delays, and project health into dashboards and reports teams can filter and discuss together.",
      "اجمع الإنجاز والمخرجات والتأخيرات وحالة المشاريع في لوحات وتقارير يستطيع الفريق تصفيتها ومناقشتها معًا."
    ),
    challengeTitle: t(
      "When reporting cannot answer the question",
      "عندما لا تستطيع التقارير الإجابة عن السؤال"
    ),
    processTitle: t(
      "Move from live work to useful insight",
      "انتقل من العمل الجاري إلى رؤية مفيدة"
    ),
    benefitsTitle: t("Shared visibility for better decisions", "رؤية مشتركة لقرارات أفضل"),
    teamTitle: t("Reporting for every decision maker", "تقارير لكل صانع قرار"),
    mediaTitle: t("See dashboards and reports in action", "شاهد لوحات المعلومات والتقارير عمليًا"),
    ctaTitle: t("Ready to manage from shared evidence?", "هل أنت مستعد للإدارة من أدلة مشتركة؟"),
    problems: [
      t("Fragmented status data", "بيانات حالة مجزأة"),
      t("Delayed performance reporting", "تقارير أداء متأخرة"),
      t("Unclear project health", "حالة مشروع غير واضحة"),
      t("Rigid report views", "عروض تقارير جامدة"),
      t("Decisions without evidence", "قرارات بلا أدلة")
    ],
    steps: [
      t("Choose the reporting scope", "اختر نطاق التقرير"),
      t("Apply useful filters", "طبّق المرشحات المفيدة"),
      t("Review completion and output", "راجع الإنجاز والمخرجات"),
      t("Identify trends and risk", "حدّد الاتجاهات والمخاطر"),
      t("Share the decision view", "شارك عرض القرار")
    ],
    benefits: [
      t("Live completion visibility", "رؤية مباشرة للإنجاز"),
      t("Comparable team output", "مخرجات فريق قابلة للمقارنة"),
      t("Earlier project-health signals", "إشارات مبكرة لحالة المشروع"),
      t("Flexible filtered views", "عروض مرنة قابلة للتصفية"),
      t("Faster operating reviews", "مراجعات تشغيلية أسرع"),
      t("Evidence-based decisions", "قرارات قائمة على الأدلة")
    ],
    teamUseCases: [
      t("Executives", "التنفيذيون"),
      t("Portfolio leaders", "قادة المحافظ"),
      t("Project management offices", "مكاتب إدارة المشاريع"),
      t("Operations leaders", "قادة العمليات"),
      t("Team managers", "مديرو الفرق"),
      t("Client reporting teams", "فرق تقارير العملاء")
    ],
    mediaItems: [
      t("Executive dashboard", "لوحة المعلومات التنفيذية"),
      t("Filtered performance report", "تقرير أداء مصفى"),
      t("Project health view", "عرض حالة المشروع")
    ],
    relatedFeatureKeys: [
      "team-performance-tracking",
      "workload-view",
      "time-tracking",
      "goals-responsibilities"
    ]
  })
] as const satisfies readonly PublicFeatureDetailSeed[];
