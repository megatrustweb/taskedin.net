type JsonObject = Record<string, unknown>;

export const publicFaqsWidgetKeys = [
  "inner_hero",
  "faq_accordion",
  "cards_grid",
  "cta_banner"
] as const;
export const publicFaqsDefaultWidgetKeys = publicFaqsWidgetKeys;

export const publicFaqsSeo = {
  metaTitleAr: "الأسئلة الشائعة عن Taskedin",
  metaTitleEn: "Taskedin FAQs | Product, Pricing, Onboarding and Support",
  metaDescriptionAr:
    "تعرّف على طريقة استخدام المهام ومساحات العمل والاجتماعات وتقارير الفريق في Taskedin، وكيفية بدء التجربة المجانية وطلب عرض سعر.",
  metaDescriptionEn:
    "Get help with Taskedin tasks, workspaces, meetings and team reports. Find out how to start a trial or request a quote."
} as const;

export const publicFaqCategorySeeds = [
  { key: "product", nameEn: "Product", nameAr: "المنتج" },
  {
    key: "tasks-workspaces",
    nameEn: "Tasks & Workspaces",
    nameAr: "المهام ومساحات العمل"
  },
  { key: "meetings", nameEn: "Meetings", nameAr: "الاجتماعات" },
  {
    key: "reports-dashboards",
    nameEn: "Reports & Dashboards",
    nameAr: "التقارير ولوحات المعلومات"
  },
  { key: "pricing", nameEn: "Pricing", nameAr: "الأسعار" },
  { key: "onboarding", nameEn: "Onboarding", nameAr: "دليل الاستخدام" },
  { key: "support", nameEn: "Support", nameAr: "الدعم" },
  { key: "security", nameEn: "Security", nameAr: "الأمان" }
] as const;

export type PublicFaqCategoryKey = (typeof publicFaqCategorySeeds)[number]["key"];

export const publicFaqItemSeeds = [
  {
    id: "faq-product-purpose",
    categoryKey: "product" as const,
    questionEn: "What is Taskedin used for?",
    questionAr: "فيمَ يُستخدم Taskedin؟",
    answerEn:
      "<p>Use Taskedin to give each task an owner and a due date. Keep files and comments with the task, then check the project to see what’s new, in progress or complete.</p>",
    answerAr:
      "<p>حدّد لكل مهمة مسؤولًا وموعد تسليم، وأضف الملفات والتعليقات داخل المهمة نفسها. افتح المشروع بعد ذلك لتعرف ما أُنجز وما لا يزال قيد التنفيذ وما أُضيف حديثًا.</p>",
    relatedLabelEn: "Explore features",
    relatedLabelAr: "استكشف المميزات",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 0
  },
  {
    id: "faq-product-audience",
    categoryKey: "tasks-workspaces" as const,
    questionEn: "Who is Taskedin designed for?",
    questionAr: "لمن صُمم Taskedin؟",
    answerEn:
      "<p>Teams use Taskedin to divide up work and follow it through. For example, a designer can attach a draft to a task, a reviewer can leave feedback there, and the project lead can check progress without asking for a separate update.</p>",
    answerAr:
      "<p>يناسب الفرق التي تتعاون في تنفيذ العمل ومراجعته. مثلًا، يرفق المصمم مسودة بالمهمة ويكتب المراجع ملاحظاته عليها، ويتابع مسؤول المشروع التقدم دون طلب تقرير منفصل.</p>",
    relatedLabelEn: "See how teams work",
    relatedLabelAr: "تعرّف على طريقة عمل الفرق",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 1
  },
  {
    id: "faq-manager-tracking",
    categoryKey: "reports-dashboards" as const,
    questionEn: "How does Taskedin help managers track work?",
    questionAr: "كيف يساعد Taskedin المديرين على متابعة العمل؟",
    answerEn:
      "<p>Open a team member’s report to compare assigned tasks with those finished on time or after the deadline. If deadlines keep slipping, review the tasks with that person to find out what’s blocking the work.</p>",
    answerAr:
      "<p>راجع تقرير كل عضو في الفريق وقارن عدد المهام المسندة إليه بما أنجزه في الموعد وبعده. إذا تكرر التأخير، راجع معه المهام المتأخرة لمعرفة ما يعطّل العمل.</p>",
    relatedLabelEn: "Explore reporting features",
    relatedLabelAr: "استكشف مميزات التقارير",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 2
  },
  {
    id: "faq-work-one-place",
    categoryKey: "meetings" as const,
    questionEn: "Can teams manage tasks, meetings, and reports in one place?",
    questionAr: "هل يمكن للفرق إدارة المهام والاجتماعات والتقارير في مكان واحد؟",
    answerEn:
      "<p>Yes. You can meet in Taskedin, assign the agreed work to team members and follow the results in reports. Keep questions about a particular task in its own conversation so everyone working on it can follow the discussion.</p>",
    answerAr:
      "<p>نعم. يمكنك عقد اجتماع في Taskedin، ثم توزيع ما اتفقتم عليه في صورة مهام ومتابعة الإنجاز في التقارير. اطرح الأسئلة المتعلقة بكل مهمة في محادثتها حتى يتمكن المشاركون فيها من متابعة النقاش.</p>",
    relatedLabelEn: "Explore features",
    relatedLabelAr: "استكشف المميزات",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 3
  },
  {
    id: "faq-pricing-cms",
    categoryKey: "pricing" as const,
    questionEn: "How can I get a quote for my team?",
    questionAr: "كيف أحصل على عرض سعر لفريقي؟",
    answerEn:
      "<p>Choose a plan, select Request a quote, and enter your team size and contact details. You can also select modules and describe your needs.</p>",
    answerAr:
      "<p>اختر الباقة واضغط على «اطلب عرض سعر»، ثم أدخل حجم فريقك وبيانات التواصل. يمكنك أيضًا تحديد الوحدات وشرح ما تحتاجه.</p>",
    relatedLabelEn: "View pricing",
    relatedLabelAr: "عرض الأسعار",
    relatedPageKey: "pricing",
    showOnHome: true,
    ordering: 4
  },
  {
    id: "faq-free-trial-destination",
    categoryKey: "pricing" as const,
    questionEn: "What should I try first in the free trial?",
    questionAr: "ماذا أجرّب أولًا خلال التجربة المجانية؟",
    answerEn:
      "<p>Start with one small project your team is already working on. Assign a task, set a deadline and attach a file. Ask a teammate to leave feedback, then check how the task appears in your project’s progress view.</p>",
    answerAr:
      "<p>ابدأ بمشروع صغير يعمل عليه فريقك بالفعل. أسند مهمة لزميل، وحدّد موعد تسليمها وأرفق ملفًا. اطلب منه إضافة تعليق، ثم تابع حالة المهمة ضمن المشروع.</p>",
    relatedLabelEn: "Start free trial",
    relatedLabelAr: "ابدأ التجربة المجانية",
    relatedExternalLinkKey: "free_trial",
    showOnHome: false,
    ordering: 5
  },
  {
    id: "faq-onboarding-management",
    categoryKey: "onboarding" as const,
    questionEn: "How do I set up my first task?",
    questionAr: "كيف أنشئ أول مهمة لي؟",
    answerEn:
      "<p>Give the task a clear outcome, such as “Review the proposal”. Choose who will do the work, set the start and due dates, and attach the proposal. You can also choose who will review the finished work.</p>",
    answerAr:
      "<p>اكتب عنوانًا يصف النتيجة المطلوبة مثل «مراجعة العرض». اختر المسؤول عن التنفيذ وحدّد تاريخَي البدء والتسليم، ثم أرفق ملف العرض. يمكنك أيضًا تحديد من سيراجع العمل بعد إنجازه.</p>",
    relatedLabelEn: "Watch onboarding tutorials",
    relatedLabelAr: "شاهد دروس الاستخدام",
    relatedPageKey: "onboarding",
    showOnHome: false,
    ordering: 6
  },
  {
    id: "faq-service-request",
    categoryKey: "support" as const,
    questionEn: "What should I include when I report a problem in Taskedin?",
    questionAr: "ما المعلومات التي تساعد فريق الدعم عند الإبلاغ عن مشكلة في Taskedin؟",
    answerEn:
      "<p>Tell support whether you’re using the web or mobile app. Describe the last step you took, what you expected and what happened instead. Include the error message if you saw one, and leave out passwords and verification codes.</p>",
    answerAr:
      "<p>اذكر إذا كنت تستخدم تطبيق الهاتف أو نسخة الويب، واشرح آخر خطوة نفّذتها وما توقّعت حدوثه وما ظهر لك بالفعل. أضف نص رسالة الخطأ إن وُجدت، وتجنّب مشاركة كلمات المرور ورموز التحقق.</p>",
    relatedLabelEn: "Submit a request",
    relatedLabelAr: "أرسل طلبًا",
    relatedPageKey: "contact-us",
    showOnHome: false,
    ordering: 7
  },
  {
    id: "faq-bilingual-content",
    categoryKey: "product" as const,
    questionEn: "Can my team use Taskedin in Arabic and English?",
    questionAr: "هل يمكن لفريقي استخدام Taskedin بالعربية والإنجليزية؟",
    answerEn:
      "<p>Yes. Taskedin offers both Arabic and English interfaces. If your team uses both languages, agree on a common way to name projects and tasks so that everyone can find the same work.</p>",
    answerAr:
      "<p>نعم، تتوفر واجهة Taskedin بالعربية والإنجليزية. إذا كان الفريق يستخدم اللغتين، اتفقوا على أسلوب موحّد لتسمية المشاريع والمهام ليسهل على الجميع العثور عليها.</p>",
    relatedLabelEn: "Learn about Taskedin",
    relatedLabelAr: "تعرّف على Taskedin",
    relatedPageKey: "about-us",
    showOnHome: false,
    ordering: 8
  },
  {
    id: "faq-missing-required-content",
    categoryKey: "security" as const,
    questionEn: "How can I avoid sharing a file with the wrong team?",
    questionAr: "كيف أتأكد أنني أشارك الملف مع الفريق الصحيح؟",
    answerEn:
      "<p>Check the workspace name and the people involved in the task before you attach the file. For a conversation between two people, use a direct chat. If you’re unsure who should have the file, check with the project lead first.</p>",
    answerAr:
      "<p>تحقّق من اسم مساحة العمل والمشاركين في المهمة قبل إرفاق الملف. إذا كانت المحادثة تخص شخصين فقط، فاستخدم المحادثة المباشرة. وعند الشك، راجع مسؤول المشروع قبل المشاركة.</p>",
    relatedLabelEn: "Contact support",
    relatedLabelAr: "تواصل مع الدعم",
    relatedPageKey: "contact-us",
    showOnHome: false,
    ordering: 9
  },
  {
    id: "faq-team-departments",
    categoryKey: "tasks-workspaces" as const,
    questionEn: "Can Taskedin organize work across different teams and departments?",
    questionAr: "هل يستطيع Taskedin تنظيم العمل بين الفرق والإدارات المختلفة؟",
    answerEn:
      "<p>Yes. Teams can organize work in shared spaces, assign clear owners and due dates, and keep progress visible across departments.</p>",
    answerAr:
      "<p>نعم. تستطيع الفرق تنظيم العمل في مساحات مشتركة، وتحديد المسؤوليات ومواعيد الاستحقاق بوضوح، وإظهار التقدم بين الإدارات.</p>",
    relatedLabelEn: "Explore team features",
    relatedLabelAr: "استكشف مميزات الفرق",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 10
  },
  {
    id: "faq-meeting-follow-up",
    categoryKey: "meetings" as const,
    questionEn: "How are meeting decisions followed up in Taskedin?",
    questionAr: "كيف تتم متابعة قرارات الاجتماعات في Taskedin؟",
    answerEn:
      "<p>Meeting decisions can become follow-up tasks with assigned owners and dates, helping teams move from discussion to accountable execution.</p>",
    answerAr:
      "<p>يمكن تحويل قرارات الاجتماعات إلى مهام متابعة مرتبطة بمسؤولين ومواعيد محددة، مما يساعد الفرق على الانتقال من النقاش إلى تنفيذ واضح.</p>",
    relatedLabelEn: "Explore meeting features",
    relatedLabelAr: "استكشف مميزات الاجتماعات",
    relatedPageKey: "features",
    showOnHome: true,
    ordering: 11
  }
] as const;

export const publicHomeFaqColumnIds = {
  columnOneIds: publicFaqItemSeeds.slice(0, 5).map(({ id }) => id),
  columnTwoIds: publicFaqItemSeeds.slice(5, 10).map(({ id }) => id)
} as const;

export interface PublicFaqsWidgetSeed {
  key: (typeof publicFaqsWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicFaqsSeed(
  publicDesignMediaIds: Readonly<Record<string, string>> = {}
): PublicFaqsWidgetSeed[] {
  const mediaId = publicDesignMediaIds["contact-hero"];
  const accents = [
    { id: "search", iconKey: "search" },
    { id: "support", iconKey: "headset" },
    { id: "answers", iconKey: "help" }
  ];
  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Help Center",
        title: "Answers to Your Taskedin Questions",
        description:
          "Search the FAQs for help with tasks, meetings and reports. If you still have a question, contact our support team.",
        secondaryCtaLabel: "Contact Support",
        mediaAlt: "Taskedin workspace preview on a laptop",
        accents
      },
      contentAr: {
        eyebrow: "مركز المساعدة",
        title: "إجابات عن أسئلتك حول Taskedin",
        description:
          "ابحث في الأسئلة الشائعة عن المهام والاجتماعات والتقارير، أو تواصل مع فريق الدعم إذا احتجت إلى مساعدة إضافية.",
        secondaryCtaLabel: "تواصل مع الدعم",
        mediaAlt: "معاينة مساحة عمل Taskedin على حاسوب محمول",
        accents
      },
      config: {
        ...(mediaId ? { mediaId } : {}),
        secondaryCtaLink: "/contact-us",
        presentation: {
          widgetKey: "inner_hero",
          preset: "contactHero",
          alignment: "start",
          background: "soft",
          density: "spacious",
          intensity: 14,
          layout: "split",
          mediaPosition: "end",
          motion: "reveal",
          windowBehavior: {
            compact: { layout: "stack", mediaPosition: "bottom" },
            medium: { layout: "stack", mediaPosition: "bottom" }
          }
        }
      },
      status: "ACTIVE"
    },
    {
      key: "faq_accordion",
      ordering: 1,
      contentEn: {
        eyebrow: "Frequently Asked Questions",
        title: "Find an answer",
        description: "Search by keyword or choose a topic to narrow down the answers.",
        searchLabel: "Search questions and answers",
        allLabel: "All",
        clearLabel: "Clear search",
        resultLabel: "questions",
        emptyTitle: "Need help with Taskedin?",
        emptyDescription: "Please check again later or contact the Taskedin team.",
        noResultsTitle: "No matching questions",
        noResultsDescription: "Try another search term or category.",
        relatedLabel: "Related"
      },
      contentAr: {
        eyebrow: "الأسئلة الشائعة",
        title: "ابحث عن إجابة",
        description: "ابحث بكلمة من سؤالك أو اختر موضوعًا لعرض الإجابات المتعلقة به.",
        searchLabel: "ابحث في الأسئلة والإجابات",
        allLabel: "الكل",
        clearLabel: "مسح البحث",
        resultLabel: "أسئلة",
        emptyTitle: "تحتاج مساعدة في استخدام Taskedin؟",
        emptyDescription: "يرجى المحاولة لاحقًا أو التواصل مع فريق Taskedin.",
        noResultsTitle: "لا توجد أسئلة مطابقة",
        noResultsDescription: "جرّب عبارة بحث أو تصنيفًا آخر.",
        relatedLabel: "ذو صلة"
      },
      config: {
        localPlaceholder: true,
        searchEnabled: true,
        categoriesEnabled: true,
        initialExpandedCount: 3,
        presentation: {
          widgetKey: "faq_accordion",
          preset: "faqsDirectory",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 10,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "cards_grid",
      ordering: 2,
      contentEn: {
        eyebrow: "Helpful Next Steps",
        title: "Still Looking for an Answer?",
        description: "Explore the app, compare plans or get help from the Taskedin team.",
        cards: [
          {
            id: "features",
            iconKey: "grid",
            title: "Explore Features",
            description: "See how tasks, meetings and reports fit together in a project.",
            actionLabel: "View features",
            actionLink: "/features"
          },
          {
            id: "pricing",
            iconKey: "tag",
            title: "View Pricing",
            description: "Compare the features in each plan and request a quote for your team.",
            actionLabel: "View pricing",
            actionLink: "/pricing"
          },
          {
            id: "onboarding",
            iconKey: "play",
            title: "Watch Onboarding",
            description: "Follow short videos to get started in your workspace.",
            actionLabel: "Browse tutorials",
            actionLink: "/onboarding"
          },
          {
            id: "support",
            iconKey: "message",
            title: "Contact Support",
            description: "Describe the issue you ran into and how to reach you.",
            actionLabel: "Contact us",
            actionLink: "/contact-us"
          }
        ]
      },
      contentAr: {
        eyebrow: "الخطوة التالية",
        title: "ما زلت تبحث عن إجابة؟",
        description: "استكشف التطبيق، وقارن الباقات، أو اطلب المساعدة من فريق Taskedin.",
        cards: [
          {
            id: "features",
            iconKey: "grid",
            title: "استكشف المميزات",
            description: "اكتشف كيف تتابع مهام المشروع واجتماعاته وتقاريره.",
            actionLabel: "عرض المميزات",
            actionLink: "/features"
          },
          {
            id: "pricing",
            iconKey: "tag",
            title: "عرض الأسعار",
            description: "قارن المميزات المتاحة في كل باقة واطلب عرض سعر لفريقك.",
            actionLabel: "عرض الأسعار",
            actionLink: "/pricing"
          },
          {
            id: "onboarding",
            iconKey: "play",
            title: "شاهد دليل الاستخدام",
            description: "شاهد دروسًا قصيرة تساعدك على البدء في مساحة عملك.",
            actionLabel: "تصفح الدروس",
            actionLink: "/onboarding"
          },
          {
            id: "support",
            iconKey: "message",
            title: "تواصل مع الدعم",
            description: "اشرح المشكلة التي واجهتك وأخبرنا كيف نتواصل معك.",
            actionLabel: "تواصل معنا",
            actionLink: "/contact-us"
          }
        ]
      },
      config: {
        localPlaceholder: true,
        presentation: {
          widgetKey: "cards_grid",
          preset: "faqsNextSteps",
          alignment: "center",
          background: "soft",
          density: "spacious",
          intensity: 10,
          layout: "grid",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "cta_banner",
      ordering: 3,
      contentEn: {
        title: "Ready to start your first project?",
        description: "Try Taskedin with your team or talk to us about the way you work.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Contact Support"
      },
      contentAr: {
        title: "هل أنت مستعد لبدء مشروعك الأول؟",
        description: "جرّب Taskedin مع فريقك أو تواصل معنا لنساعدك في اختيار ما يناسب طريقة عملكم.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "تواصل مع الدعم"
      },
      config: {
        localPlaceholder: true,
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/contact-us",
        presentation: {
          widgetKey: "cta_banner",
          preset: "faqsCta",
          alignment: "center",
          background: "brand",
          density: "spacious",
          intensity: 16,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    }
  ];
}

export function isLegacyFaqsComposition(widgets: readonly { key: string; config?: unknown }[]) {
  if (widgets.length !== 2) return false;
  if (widgets[0]?.key !== "inner_hero" || widgets[1]?.key !== "faq_accordion") return false;
  return widgets.every((widget) => {
    if (!widget.config || typeof widget.config !== "object" || Array.isArray(widget.config)) {
      return true;
    }
    const presentation = (widget.config as JsonObject).presentation;
    return (
      presentation === undefined ||
      (typeof presentation === "object" &&
        presentation !== null &&
        !Array.isArray(presentation) &&
        ((presentation as JsonObject).preset === undefined ||
          (presentation as JsonObject).preset === "default"))
    );
  });
}
