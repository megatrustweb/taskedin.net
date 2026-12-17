import {
  definePublicFeatureDetailSeed,
  featureText as t,
  type PublicFeatureDetailSeed
} from "./public-feature-detail-types.ts";

export const publicFeatureAdministrationSeeds = [
  definePublicFeatureDetailSeed({
    key: "team-performance-tracking",
    titleEn: "Team Performance",
    titleAr: "أداء الفريق",
    categoryKey: "team-performance",
    iconKey: "target",
    summaryEn:
      "Review individual and team trends fairly, support coaching, and connect accountability to documented work.",
    summaryAr: "راجع اتجاهات أداء الأفراد والفرق بعدل وادعم التوجيه واربط المساءلة بالعمل الموثق.",
    heroTitle: t(
      "Turn work history into <highlight>fairer performance insight</highlight>",
      "حوّل سجل العمل إلى <highlight>رؤية أداء أكثر عدلًا</highlight>"
    ),
    heroDescription: t(
      "Use documented completion, contribution, workload, and trends to guide coaching without reducing people to one number.",
      "استخدم الإنجاز والمساهمة وعبء العمل والاتجاهات الموثقة لتوجيه التطوير دون اختزال الأشخاص في رقم واحد."
    ),
    challengeTitle: t(
      "Why performance conversations lack context",
      "لماذا تفتقر حوارات الأداء إلى السياق"
    ),
    processTitle: t("Review performance with balanced evidence", "راجع الأداء بأدلة متوازنة"),
    benefitsTitle: t(
      "More useful and responsible performance reviews",
      "مراجعات أداء أكثر فائدة ومسؤولية"
    ),
    teamTitle: t("Performance context for every people leader", "سياق أداء لكل قائد أفراد"),
    mediaTitle: t("See team trends in context", "شاهد اتجاهات الفريق ضمن سياقها"),
    ctaTitle: t("Ready for better performance conversations?", "هل أنت مستعد لحوارات أداء أفضل؟"),
    problems: [
      t("Subjective reviews", "مراجعات ذاتية الانطباع"),
      t("Missing contribution history", "سجل مساهمة مفقود"),
      t("Workload context ignored", "تجاهل سياق عبء العمل"),
      t("Late coaching signals", "إشارات توجيه متأخرة"),
      t("Accountability without evidence", "مساءلة بلا أدلة")
    ],
    steps: [
      t("Choose the review period", "اختر فترة المراجعة"),
      t("Review work and outcomes", "راجع العمل والنتائج"),
      t("Compare team trends", "قارن اتجاهات الفريق"),
      t("Add workload context", "أضف سياق عبء العمل"),
      t("Plan coaching actions", "خطط لإجراءات التوجيه")
    ],
    benefits: [
      t("Documented contribution", "مساهمة موثقة"),
      t("Fairer review context", "سياق مراجعة أكثر عدلًا"),
      t("Earlier coaching opportunities", "فرص توجيه أبكر"),
      t("Visible team trends", "اتجاهات فريق ظاهرة"),
      t("Balanced accountability", "مساءلة متوازنة"),
      t("Clearer development plans", "خطط تطوير أوضح")
    ],
    teamUseCases: [
      t("People managers", "مديرو الأفراد"),
      t("Department leaders", "قادة الإدارات"),
      t("People operations", "عمليات الموارد البشرية"),
      t("Project leaders", "قادة المشاريع"),
      t("Executive teams", "الفرق التنفيذية"),
      t("Coaches and mentors", "المدربون والموجهون")
    ],
    mediaItems: [
      t("Team trend overview", "نظرة عامة لاتجاهات الفريق"),
      t("Individual work context", "سياق عمل الفرد"),
      t("Coaching review record", "سجل مراجعة التوجيه")
    ],
    relatedFeatureKeys: [
      "detailed-reports",
      "goals-responsibilities",
      "workload-view",
      "roles-permissions"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "roles-permissions",
    titleEn: "Roles & Permissions",
    titleAr: "الأدوار والصلاحيات",
    categoryKey: "administration",
    iconKey: "shield",
    summaryEn:
      "Scope access by workspace and project role so sensitive information stays governed without blocking collaboration.",
    summaryAr:
      "حدّد الوصول حسب دور مساحة العمل والمشروع لتبقى المعلومات الحساسة محكومة دون تعطيل التعاون.",
    heroTitle: t(
      "Give the right people <highlight>the right access</highlight>",
      "امنح الأشخاص المناسبين <highlight>الوصول المناسب</highlight>"
    ),
    heroDescription: t(
      "Apply clear workspace and project roles while protecting sensitive context and keeping everyday collaboration practical.",
      "طبّق أدوارًا واضحة لمساحات العمل والمشاريع مع حماية السياق الحساس وإبقاء التعاون اليومي عمليًا."
    ),
    challengeTitle: t("Where unmanaged access creates risk", "أين يصنع الوصول غير المُدار المخاطر"),
    processTitle: t("Set access with clear operational scope", "اضبط الوصول بنطاق تشغيلي واضح"),
    benefitsTitle: t("Governance that supports the work", "حوكمة تدعم العمل"),
    teamTitle: t("Appropriate access for every responsibility", "وصول مناسب لكل مسؤولية"),
    mediaTitle: t("See roles and access in action", "شاهد الأدوار والوصول عمليًا"),
    ctaTitle: t("Ready to govern access with confidence?", "هل أنت مستعد لحوكمة الوصول بثقة؟"),
    problems: [
      t("Overbroad workspace access", "وصول واسع أكثر من اللازم"),
      t("Unclear project roles", "أدوار مشروع غير واضحة"),
      t("Sensitive context exposure", "كشف سياق حساس"),
      t("Inconsistent permission changes", "تغييرات صلاحيات غير متسقة"),
      t("Weak access accountability", "مساءلة وصول ضعيفة")
    ],
    steps: [
      t("Define the responsibility", "حدّد المسؤولية"),
      t("Choose the role scope", "اختر نطاق الدور"),
      t("Assign workspace access", "أسند وصول مساحة العمل"),
      t("Refine project permissions", "اضبط صلاحيات المشروع"),
      t("Review access regularly", "راجع الوصول بانتظام")
    ],
    benefits: [
      t("Scoped information access", "وصول محدد للمعلومات"),
      t("Clear role ownership", "مسؤولية واضحة للأدوار"),
      t("Protected sensitive work", "عمل حساس محمي"),
      t("Consistent governance", "حوكمة متسقة"),
      t("Simpler access reviews", "مراجعات وصول أبسط"),
      t("Safer collaboration", "تعاون أكثر أمانًا")
    ],
    teamUseCases: [
      t("Workspace administrators", "مسؤولو مساحات العمل"),
      t("Project owners", "مسؤولو المشاريع"),
      t("Department managers", "مديرو الإدارات"),
      t("External collaborators", "المتعاونون الخارجيون"),
      t("Compliance teams", "فرق الامتثال"),
      t("IT administrators", "مسؤولو تقنية المعلومات")
    ],
    mediaItems: [
      t("Role directory", "دليل الأدوار"),
      t("Workspace access settings", "إعدادات وصول مساحة العمل"),
      t("Permission review", "مراجعة الصلاحيات")
    ],
    relatedFeatureKeys: [
      "custom-workspaces",
      "arabic-first-bilingual-support",
      "goals-responsibilities",
      "detailed-reports"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "arabic-first-bilingual-support",
    titleEn: "Arabic-First Bilingual Experience",
    titleAr: "تجربة ثنائية اللغة مصممة للعربية أولاً",
    categoryKey: "administration",
    iconKey: "globe",
    summaryEn:
      "Support Arabic and English teams with practical RTL and LTR experiences across the same consistent work flows.",
    summaryAr:
      "ادعم الفرق العربية والإنجليزية بتجارب عملية من اليمين واليسار عبر مسارات العمل المتسقة نفسها.",
    heroTitle: t(
      "Work naturally in <highlight>Arabic and English</highlight>",
      "اعمل بطبيعية <highlight>بالعربية والإنجليزية</highlight>"
    ),
    heroDescription: t(
      "Give bilingual teams consistent navigation, readable direction, and connected workflows without treating Arabic as an afterthought.",
      "امنح الفرق ثنائية اللغة تنقلًا متسقًا واتجاهًا مقروءًا ومسارات مترابطة دون التعامل مع العربية كإضافة لاحقة."
    ),
    challengeTitle: t(
      "Where bilingual tools create friction",
      "أين تصنع الأدوات ثنائية اللغة الاحتكاك"
    ),
    processTitle: t(
      "Move through one workflow in either language",
      "تنقّل في سير عمل واحد بأي من اللغتين"
    ),
    benefitsTitle: t(
      "A work experience built for bilingual teams",
      "تجربة عمل مبنية للفرق ثنائية اللغة"
    ),
    teamTitle: t(
      "Consistent work across languages and directions",
      "عمل متسق عبر اللغات والاتجاهات"
    ),
    mediaTitle: t("See bilingual workflows in action", "شاهد مسارات العمل ثنائية اللغة عمليًا"),
    ctaTitle: t(
      "Ready for work that feels native in Arabic?",
      "هل أنت مستعد لعمل يبدو أصيلًا بالعربية؟"
    ),
    problems: [
      t("Arabic added as an afterthought", "إضافة العربية كفكرة لاحقة"),
      t("Inconsistent RTL layouts", "تخطيطات يمين إلى يسار غير متسقة"),
      t("Disconnected language experiences", "تجارب لغوية منفصلة"),
      t("Hard-to-read mixed content", "محتوى مختلط صعب القراءة"),
      t("Different workflows by language", "مسارات عمل مختلفة حسب اللغة")
    ],
    steps: [
      t("Choose the working language", "اختر لغة العمل"),
      t("Navigate in the natural direction", "تنقّل بالاتجاه الطبيعي"),
      t("Create bilingual work records", "أنشئ سجلات عمل ثنائية اللغة"),
      t("Collaborate across language preference", "تعاون عبر تفضيلات اللغة"),
      t("Keep one consistent workflow", "حافظ على سير عمل واحد")
    ],
    benefits: [
      t("Native RTL usability", "سهولة استخدام أصيلة من اليمين"),
      t("Consistent LTR experience", "تجربة متسقة من اليسار"),
      t("Clear mixed-language reading", "قراءة واضحة للمحتوى المختلط"),
      t("Shared bilingual records", "سجلات مشتركة ثنائية اللغة"),
      t("Lower adoption friction", "احتكاك أقل عند التبني"),
      t("One operating model", "نموذج تشغيل واحد")
    ],
    teamUseCases: [
      t("Arabic-first organizations", "المؤسسات التي تعتمد العربية أولًا"),
      t("Bilingual regional teams", "الفرق الإقليمية ثنائية اللغة"),
      t("Cross-border operations", "العمليات العابرة للحدود"),
      t("Client-facing teams", "الفرق المواجهة للعملاء"),
      t("Government teams", "الفرق الحكومية"),
      t("Multilingual leadership", "القيادة متعددة اللغات")
    ],
    mediaItems: [
      t("Arabic workspace", "مساحة العمل العربية"),
      t("English workspace", "مساحة العمل الإنجليزية"),
      t("Bilingual activity flow", "مسار النشاط ثنائي اللغة")
    ],
    relatedFeatureKeys: [
      "custom-workspaces",
      "comments-files-updates",
      "roles-permissions",
      "meetings-decisions"
    ]
  })
] as const satisfies readonly PublicFeatureDetailSeed[];
