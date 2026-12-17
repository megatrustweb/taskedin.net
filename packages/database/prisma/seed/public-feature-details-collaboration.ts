import {
  definePublicFeatureDetailSeed,
  featureText as t,
  type PublicFeatureDetailSeed
} from "./public-feature-detail-types.ts";

export const publicFeatureCollaborationSeeds = [
  definePublicFeatureDetailSeed({
    key: "meetings-decisions",
    titleEn: "Meetings & Decisions",
    titleAr: "الاجتماعات والقرارات",
    categoryKey: "meetings",
    iconKey: "calendar-check",
    summaryEn:
      "Prepare agendas, capture notes and decisions, assign action items, and preserve a reliable follow-up record.",
    summaryAr:
      "جهّز جداول الأعمال وسجّل الملاحظات والقرارات وأسند بنود العمل واحتفظ بسجل موثوق للمتابعة.",
    heroTitle: t(
      "Turn every meeting into <highlight>documented action</highlight>",
      "حوّل كل اجتماع إلى <highlight>عمل موثّق</highlight>"
    ),
    heroDescription: t(
      "Keep the agenda, attendees, discussion, decisions, and assigned follow-ups connected long after the call ends.",
      "أبقِ جدول الأعمال والحضور والنقاش والقرارات والمتابعات المسندة مترابطة بعد انتهاء الاجتماع."
    ),
    challengeTitle: t("What gets lost after meetings", "ما الذي يضيع بعد الاجتماعات"),
    processTitle: t("From agenda to completed follow-up", "من جدول الأعمال إلى متابعة مكتملة"),
    benefitsTitle: t("Meetings that move work forward", "اجتماعات تدفع العمل إلى الأمام"),
    teamTitle: t("A decision record for every team", "سجل قرارات لكل فريق"),
    mediaTitle: t("See meeting follow-up in action", "شاهد متابعة الاجتماعات عمليًا"),
    ctaTitle: t("Ready to make decisions actionable?", "هل أنت مستعد لجعل القرارات قابلة للتنفيذ؟"),
    problems: [
      t("Unprepared agendas", "جداول أعمال غير مجهزة"),
      t("Scattered meeting notes", "ملاحظات اجتماع مشتتة"),
      t("Unrecorded decisions", "قرارات غير مسجلة"),
      t("Ownerless action items", "بنود عمل بلا مسؤول"),
      t("Missing follow-up history", "سجل متابعة مفقود")
    ],
    steps: [
      t("Prepare the agenda", "جهّز جدول الأعمال"),
      t("Record notes and attendees", "سجّل الملاحظات والحضور"),
      t("Capture each decision", "وثّق كل قرار"),
      t("Assign action items", "أسند بنود العمل"),
      t("Review follow-up status", "راجع حالة المتابعة")
    ],
    benefits: [
      t("Focused discussions", "نقاشات مركزة"),
      t("Reliable decision history", "سجل قرارات موثوق"),
      t("Owned next steps", "خطوات تالية مسندة"),
      t("Faster follow-up", "متابعة أسرع"),
      t("Fewer repeated debates", "نقاشات مكررة أقل"),
      t("Stronger meeting accountability", "مساءلة أقوى للاجتماعات")
    ],
    teamUseCases: [
      t("Leadership meetings", "اجتماعات القيادة"),
      t("Project reviews", "مراجعات المشاريع"),
      t("Client meetings", "اجتماعات العملاء"),
      t("Operations stand-ups", "اجتماعات العمليات الدورية"),
      t("Hiring panels", "لجان التوظيف"),
      t("Cross-team planning", "التخطيط بين الفرق")
    ],
    mediaItems: [
      t("Meeting agenda", "جدول أعمال الاجتماع"),
      t("Decision register", "سجل القرارات"),
      t("Action-item follow-up", "متابعة بنود العمل")
    ],
    relatedFeatureKeys: [
      "comments-files-updates",
      "project-task-management",
      "goals-responsibilities",
      "time-tracking"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "comments-files-updates",
    titleEn: "Comments, Files & Activity Updates",
    titleAr: "التعليقات والملفات وتحديثات النشاط",
    categoryKey: "communication",
    iconKey: "message-square",
    summaryEn:
      "Keep comments, attachments, progress updates, and activity history beside the work they explain.",
    summaryAr: "احتفظ بالتعليقات والمرفقات وتحديثات التقدم وسجل النشاط بجوار العمل الذي تشرحه.",
    heroTitle: t(
      "Keep every update <highlight>with the work</highlight>",
      "أبقِ كل تحديث <highlight>مرتبطًا بالعمل</highlight>"
    ),
    heroDescription: t(
      "Give teams one traceable timeline for conversations, files, changes, and progress instead of scattering context across channels.",
      "امنح الفرق خطًا زمنيًا واحدًا قابلًا للتتبع للمحادثات والملفات والتغييرات والتقدم بدل تشتيت السياق بين القنوات."
    ),
    challengeTitle: t("Why work context disappears", "لماذا يختفي سياق العمل"),
    processTitle: t("Build a complete activity record", "أنشئ سجل نشاط متكاملًا"),
    benefitsTitle: t("Communication with lasting context", "تواصل يحتفظ بسياقه"),
    teamTitle: t("Connected updates for every collaborator", "تحديثات مترابطة لكل متعاون"),
    mediaTitle: t("See contextual collaboration in action", "شاهد التعاون المرتبط بالسياق عمليًا"),
    ctaTitle: t("Ready to keep context easy to find?", "هل أنت مستعد لإبقاء السياق سهل الوصول؟"),
    problems: [
      t("Comments in separate channels", "تعليقات في قنوات منفصلة"),
      t("Files without task context", "ملفات بلا سياق للمهمة"),
      t("Invisible progress changes", "تغييرات تقدم غير ظاهرة"),
      t("Unclear update history", "سجل تحديثات غير واضح"),
      t("Repeated status questions", "أسئلة حالة متكررة")
    ],
    steps: [
      t("Open the work record", "افتح سجل العمل"),
      t("Add the relevant comment", "أضف التعليق المرتبط"),
      t("Attach supporting files", "أرفق الملفات الداعمة"),
      t("Post a progress update", "انشر تحديث التقدم"),
      t("Review the activity timeline", "راجع الخط الزمني للنشاط")
    ],
    benefits: [
      t("Shared work context", "سياق عمل مشترك"),
      t("Traceable attachments", "مرفقات قابلة للتتبع"),
      t("Current team updates", "تحديثات فريق محدثة"),
      t("Faster handoffs", "عمليات تسليم أسرع"),
      t("Fewer duplicate questions", "أسئلة مكررة أقل"),
      t("Auditable activity history", "سجل نشاط قابل للتدقيق")
    ],
    teamUseCases: [
      t("Distributed teams", "الفرق الموزعة"),
      t("Client service teams", "فرق خدمة العملاء"),
      t("Creative teams", "الفرق الإبداعية"),
      t("Product delivery teams", "فرق تسليم المنتجات"),
      t("Operations teams", "فرق العمليات"),
      t("Compliance reviewers", "مراجعو الامتثال")
    ],
    mediaItems: [
      t("Task conversation", "محادثة المهمة"),
      t("File and attachment view", "عرض الملفات والمرفقات"),
      t("Activity timeline", "الخط الزمني للنشاط")
    ],
    relatedFeatureKeys: [
      "meetings-decisions",
      "custom-workspaces",
      "project-task-management",
      "arabic-first-bilingual-support"
    ]
  }),
  definePublicFeatureDetailSeed({
    key: "custom-workspaces",
    titleEn: "Custom Workspaces",
    titleAr: "مساحات العمل المخصصة",
    categoryKey: "projects-workspaces",
    iconKey: "layers",
    summaryEn:
      "Separate teams and projects into clearly named workspaces with intentional membership, visibility, and structure.",
    summaryAr:
      "افصل الفرق والمشاريع في مساحات عمل واضحة الأسماء مع عضوية وظهور وهيكل مقصود لكل مساحة.",
    heroTitle: t(
      "Give every team a <highlight>workspace that fits</highlight>",
      "امنح كل فريق <highlight>مساحة عمل تناسبه</highlight>"
    ),
    heroDescription: t(
      "Organize people and projects without mixing sensitive context, unclear membership, or unrelated workflows.",
      "نظّم الأشخاص والمشاريع دون خلط السياق الحساس أو العضوية غير الواضحة أو مسارات العمل غير المرتبطة."
    ),
    challengeTitle: t(
      "When one shared space becomes cluttered",
      "عندما تصبح المساحة المشتركة مزدحمة"
    ),
    processTitle: t("Shape a workspace around the team", "شكّل مساحة العمل حول احتياجات الفريق"),
    benefitsTitle: t("Structure without organizational friction", "هيكل واضح دون تعقيد تنظيمي"),
    teamTitle: t("A focused home for every kind of work", "موطن مركز لكل نوع من العمل"),
    mediaTitle: t("See workspace structure in action", "شاهد هيكل مساحات العمل عمليًا"),
    ctaTitle: t("Ready to organize work your way?", "هل أنت مستعد لتنظيم العمل بطريقتك؟"),
    problems: [
      t("Mixed team priorities", "أولويات فرق مختلطة"),
      t("Unclear membership", "عضوية غير واضحة"),
      t("Overexposed project context", "سياق مشروع ظاهر أكثر من اللازم"),
      t("Inconsistent naming", "تسمية غير متسقة"),
      t("Flat workspace structure", "هيكل مساحة عمل مسطح")
    ],
    steps: [
      t("Name the workspace", "سمّ مساحة العمل"),
      t("Define its purpose", "حدّد غرضها"),
      t("Invite the right members", "ادعُ الأعضاء المناسبين"),
      t("Set visibility and roles", "اضبط الظهور والأدوار"),
      t("Organize projects inside it", "نظّم المشاريع داخلها")
    ],
    benefits: [
      t("Focused team context", "سياق فريق مركز"),
      t("Intentional membership", "عضوية مقصودة"),
      t("Clear workspace naming", "تسمية واضحة للمساحات"),
      t("Safer information boundaries", "حدود معلومات أكثر أمانًا"),
      t("Flexible project structure", "هيكل مشاريع مرن"),
      t("Simpler navigation", "تنقل أبسط")
    ],
    teamUseCases: [
      t("Departments", "الإدارات"),
      t("Client accounts", "حسابات العملاء"),
      t("Programs and portfolios", "البرامج والمحافظ"),
      t("Regional teams", "الفرق الإقليمية"),
      t("Confidential initiatives", "المبادرات السرية"),
      t("Temporary project groups", "مجموعات المشاريع المؤقتة")
    ],
    mediaItems: [
      t("Workspace directory", "دليل مساحات العمل"),
      t("Membership settings", "إعدادات العضوية"),
      t("Project structure", "هيكل المشاريع")
    ],
    relatedFeatureKeys: [
      "roles-permissions",
      "comments-files-updates",
      "workload-view",
      "arabic-first-bilingual-support"
    ]
  })
] as const satisfies readonly PublicFeatureDetailSeed[];
