type JsonObject = Record<string, unknown>;

export const publicContactWidgetKeys = [
  "inner_hero",
  "contact_info",
  "service_request_form",
  "cards_grid"
] as const;
export const publicContactDefaultWidgetKeys = publicContactWidgetKeys;

export const publicContactSeo = {
  metaTitleAr: "تواصل مع Taskedin | طلبات المبيعات والدعم",
  metaTitleEn: "Contact Taskedin | Sales and Support Requests",
  metaDescriptionAr:
    "اطلب عرضًا لتاسكدين لفريقك أو تواصل معنا بخصوص إدارة المهام والمشروعات والباقات والدعم الفني.",
  metaDescriptionEn:
    "Ask about Taskedin plans, request a team demo or get help managing tasks and projects in your workspace."
} as const;

export interface PublicContactWidgetSeed {
  key: (typeof publicContactWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicContactSeed(
  publicDesignMediaIds: Readonly<Record<string, string>>
): PublicContactWidgetSeed[] {
  const heroMediaId = publicDesignMediaIds["contact-hero"];
  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Contact Us",
        title: "Let’s Start a Conversation",
        description:
          "Planning your first project in Taskedin? Ask about plans, book a walkthrough for your team or get help with a task in your workspace.",
        primaryCtaLabel: "Send a Message",
        mediaAlt: "Taskedin workspace preview on a laptop"
      },
      contentAr: {
        eyebrow: "تواصل معنا",
        title: "لنبدأ محادثة",
        description:
          "هل تبدأ مشروعك الأول في تاسكدين؟ اسأل عن الباقات، أو اطلب عرضًا لفريقك، أو تواصل معنا بخصوص مهمة في مساحة عملك.",
        primaryCtaLabel: "أرسل رسالة",
        mediaAlt: "معاينة مساحة عمل Taskedin على حاسوب محمول"
      },
      config: {
        ...(heroMediaId ? { mediaId: heroMediaId } : {}),
        primaryCtaLink: "#contact-request",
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
      key: "contact_info",
      ordering: 1,
      contentEn: {
        eyebrow: "Ways to Reach Us",
        title: "Contact Information",
        description: "Email the support team or use the form below to ask about Taskedin.",
        emailLabel: "App support",
        phoneLabel: "Phone",
        addressLabel: "Office",
        hoursLabel: "Working Hours",
        addressValue: "",
        hoursValue: "",
        missingValueLabel: "Send us a message using the form below.",
        supportTitle: "Already using Taskedin?",
        supportDescription:
          "For a sign-in issue, tell us whether you use the web, Android or iPhone app and what you see on screen.",
        supportLabel: "Visit Support",
        socialTitle: "Follow Taskedin"
      },
      contentAr: {
        eyebrow: "طرق التواصل",
        title: "بيانات التواصل",
        description:
          "راسل فريق الدعم بالبريد الإلكتروني أو أرسل سؤالك عن تاسكدين من النموذج أدناه.",
        emailLabel: "دعم التطبيق",
        phoneLabel: "الهاتف",
        addressLabel: "المكتب",
        hoursLabel: "ساعات العمل",
        addressValue: "",
        hoursValue: "",
        missingValueLabel: "أرسل لنا رسالة عبر النموذج أدناه.",
        supportTitle: "هل تستخدم Taskedin بالفعل؟",
        supportDescription:
          "لو واجهت صعوبة في تسجيل الدخول، اذكر هل تستخدم تاسكدين على الويب أو أندرويد أو آيفون، وما الذي يظهر على الشاشة.",
        supportLabel: "زيارة الدعم",
        socialTitle: "تابع Taskedin"
      },
      config: {
        email: "info@megatrust.net",
        phone: "",
        whatsapp: "",
        supportExternalLinkKey: "app_support",
        socialExternalLinkKeys: ["linkedin", "twitter", "facebook", "youtube"],
        presentation: {
          widgetKey: "contact_info",
          preset: "contactDetails",
          alignment: "center",
          background: "none",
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
      key: "service_request_form",
      ordering: 2,
      contentEn: {
        eyebrow: "Send Us a Message",
        title: "Tell Us How We Can Help",
        description: "Complete the required details and choose the request type that fits best.",
        fullNameLabel: "Full Name",
        fullNamePlaceholder: "Enter your full name",
        companyNameLabel: "Company Name",
        companyNamePlaceholder: "Enter your company name (optional)",
        emailLabel: "Work Email",
        emailPlaceholder: "name@company.com",
        phoneLabel: "Phone Number",
        phonePlaceholder: "Enter your phone number (optional)",
        countryLabel: "Country",
        countryPlaceholder: "Select a country",
        cityLabel: "City",
        cityPlaceholder: "Enter your city (optional)",
        requestTypeLabel: "Request Type",
        requestTypePlaceholder: "Select a request type",
        messageLabel: "Message",
        messagePlaceholder: "Tell us what you need help with",
        messageHelp: "Use at least 20 characters.",
        attachmentLabel: "Attachment",
        attachmentUnavailableLabel: "Attachments are not available yet.",
        submitLabel: "Send Request",
        submittingLabel: "Sending Request…",
        successTitle: "Your request was sent",
        successDescription: "Thank you. Your request is ready for the Taskedin team to review.",
        errorTitle: "We couldn’t send your request",
        errorDescription: "Review the highlighted fields and try again.",
        unavailableTitle: "Request types are not available",
        unavailableDescription: "Please try again later or use the contact details above.",
        requiredLabel: "Required",
        trustTitle: "What to include in your message",
        cards: [
          {
            id: "stored-first",
            title: "Your goal",
            description:
              "Tell us what you want to do, such as assigning tasks or tracking a project."
          },
          {
            id: "bilingual",
            title: "Team size",
            description: "For a quote, tell us how many people will use Taskedin."
          },
          {
            id: "validated",
            title: "A demo for your team",
            description:
              "Which workflow would you like to see, from a meeting decision to a completed task?"
          },
          {
            id: "staff-access",
            title: "Where you need help",
            description: "Name the screen or tool, such as the task list or project dashboard."
          },
          {
            id: "accessible",
            title: "What happened",
            description: "Describe your last step and any error message you saw."
          },
          {
            id: "queue-ready",
            title: "How to reach you",
            description: "Check your work email so we can follow up in Arabic or English."
          }
        ],
        privacyNotice:
          "Keep your account safe. Leave passwords, verification codes and private project details out of your message."
      },
      contentAr: {
        eyebrow: "أرسل لنا رسالة",
        title: "أخبرنا كيف يمكننا مساعدتك",
        description: "أكمل البيانات المطلوبة واختر نوع الطلب الأنسب.",
        fullNameLabel: "الاسم الكامل",
        fullNamePlaceholder: "أدخل اسمك الكامل",
        companyNameLabel: "اسم الشركة",
        companyNamePlaceholder: "أدخل اسم الشركة (اختياري)",
        emailLabel: "البريد الإلكتروني للعمل",
        emailPlaceholder: "name@company.com",
        phoneLabel: "رقم الهاتف",
        phonePlaceholder: "أدخل رقم الهاتف (اختياري)",
        countryLabel: "الدولة",
        countryPlaceholder: "اختر دولة",
        cityLabel: "المدينة",
        cityPlaceholder: "أدخل المدينة (اختياري)",
        requestTypeLabel: "نوع الطلب",
        requestTypePlaceholder: "اختر نوع الطلب",
        messageLabel: "الرسالة",
        messagePlaceholder: "أخبرنا بما تحتاج إلى المساعدة فيه",
        messageHelp: "استخدم 20 حرفًا على الأقل.",
        attachmentLabel: "المرفق",
        attachmentUnavailableLabel: "المرفقات غير متاحة حاليًا.",
        submitLabel: "إرسال الطلب",
        submittingLabel: "جارٍ إرسال الطلب…",
        successTitle: "تم إرسال طلبك",
        successDescription: "شكرًا لك. أصبح طلبك جاهزًا لمراجعة فريق Taskedin.",
        errorTitle: "تعذر إرسال طلبك",
        errorDescription: "راجع الحقول المحددة وحاول مرة أخرى.",
        unavailableTitle: "أنواع الطلبات غير متاحة",
        unavailableDescription: "يرجى المحاولة لاحقًا أو استخدام بيانات التواصل أعلاه.",
        requiredLabel: "مطلوب",
        trustTitle: "ما الذي نحتاج إلى معرفته؟",
        cards: [
          {
            id: "stored-first",
            title: "هدفك من استخدام تاسكدين",
            description: "اشرح ما تريد إنجازه، مثل توزيع المهام أو متابعة تقدّم مشروع."
          },
          {
            id: "bilingual",
            title: "حجم الفريق",
            description: "لطلب عرض سعر، حدّد عدد الأشخاص الذين سيستخدمون تاسكدين."
          },
          {
            id: "validated",
            title: "عرض عملي لفريقك",
            description:
              "ما الخطوات التي تودّ مشاهدتها؟ مثل تحويل قرارات اجتماع إلى مهام ومتابعة تنفيذها."
          },
          {
            id: "staff-access",
            title: "مكان المشكلة",
            description: "اذكر اسم الشاشة أو الأداة، مثل قائمة المهام أو لوحة متابعة المشروع."
          },
          {
            id: "accessible",
            title: "ما الذي حدث؟",
            description: "صف آخر خطوة نفّذتها وانقل رسالة الخطأ إن ظهرت."
          },
          {
            id: "queue-ready",
            title: "متابعة طلبك",
            description: "راجع بريد العمل واذكر إن كنت تفضّل المتابعة بالعربية أو الإنجليزية."
          }
        ],
        privacyNotice:
          "لحماية حسابك، لا تكتب كلمة المرور أو رموز التحقق أو معلومات مشروعاتك السرية في الرسالة."
      },
      config: {
        attachmentsEnabled: false,
        requestTypeSource: "publicActive",
        presentation: {
          widgetKey: "service_request_form",
          preset: "contactServiceRequest",
          alignment: "start",
          background: "soft",
          density: "spacious",
          intensity: 10,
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
      key: "cards_grid",
      ordering: 3,
      contentEn: {
        eyebrow: "Explore Taskedin",
        title: "Need Something Else?",
        description: "Explore how Taskedin works and find practical tips for your team.",
        cards: [
          {
            id: "features",
            iconKey: "grid",
            title: "Explore Features",
            description:
              "See how to assign tasks, set due dates and track progress across projects.",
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
            description: "Follow practical tutorials for getting started with Taskedin.",
            actionLabel: "Browse tutorials",
            actionLink: "/onboarding"
          },
          {
            id: "faqs",
            iconKey: "help",
            title: "Read the FAQs",
            description: "Find answers about workspaces, team members and subscriptions.",
            actionLabel: "Browse FAQs",
            actionLink: "/faqs"
          }
        ]
      },
      contentAr: {
        eyebrow: "استكشف Taskedin",
        title: "هل تحتاج إلى شيء آخر؟",
        description: "اختر ما يساعدك على البدء مع فريقك أو التعرّف على تاسكدين أكثر.",
        cards: [
          {
            id: "features",
            iconKey: "grid",
            title: "استكشف المميزات",
            description: "تعرّف على توزيع المهام وتحديد مواعيد التسليم ومتابعة تقدّم المشروعات.",
            actionLabel: "عرض المميزات",
            actionLink: "/features"
          },
          {
            id: "pricing",
            iconKey: "tag",
            title: "عرض الأسعار",
            description: "قارن المزايا المتاحة في كل باقة واطلب عرض سعر يناسب فريقك.",
            actionLabel: "عرض الأسعار",
            actionLink: "/pricing"
          },
          {
            id: "onboarding",
            iconKey: "play",
            title: "شاهد دليل الاستخدام",
            description: "اتبع دروسًا عملية للبدء في استخدام Taskedin.",
            actionLabel: "تصفح الدروس",
            actionLink: "/onboarding"
          },
          {
            id: "faqs",
            iconKey: "help",
            title: "اقرأ الأسئلة الشائعة",
            description: "اقرأ إجابات عن مساحات العمل وأعضاء الفريق والاشتراكات.",
            actionLabel: "تصفح الأسئلة",
            actionLink: "/faqs"
          }
        ]
      },
      config: {
        presentation: {
          widgetKey: "cards_grid",
          preset: "contactHelpPaths",
          alignment: "center",
          background: "none",
          density: "spacious",
          intensity: 10,
          layout: "grid",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    }
  ];
}

export function isLegacyContactComposition(widgets: readonly { key: string; config?: unknown }[]) {
  if (widgets.length !== 3) return false;
  if (
    widgets[0]?.key !== "inner_hero" ||
    widgets[1]?.key !== "contact_info" ||
    widgets[2]?.key !== "service_request_form"
  ) {
    return false;
  }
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
