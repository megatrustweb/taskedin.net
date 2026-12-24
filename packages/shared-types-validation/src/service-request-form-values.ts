import type { SupportedLanguage } from "./enums.ts";

export interface ServiceRequestFormLabels {
  attachment: string;
  attachmentUnavailable: string;
  city: string;
  cityPlaceholder: string;
  companyName: string;
  companyNamePlaceholder: string;
  country: string;
  countryPlaceholder: string;
  email: string;
  emailPlaceholder: string;
  errorDescription: string;
  errorTitle: string;
  fullName: string;
  fullNamePlaceholder: string;
  message: string;
  messageHelp: string;
  messagePlaceholder: string;
  phone: string;
  phonePlaceholder: string;
  requestType: string;
  requestTypePlaceholder: string;
  required: string;
  submit: string;
  submitting: string;
  successDescription: string;
  successTitle: string;
  unavailableDescription: string;
  unavailableTitle: string;
}

export function defaultServiceRequestFormLabels(
  language: SupportedLanguage
): ServiceRequestFormLabels {
  const ar = language === "ar";
  return {
    attachment: ar ? "المرفق" : "Attachment",
    attachmentUnavailable: ar ? "المرفقات غير متاحة حاليًا." : "Attachments are not available yet.",
    city: ar ? "المدينة" : "City",
    cityPlaceholder: ar ? "أدخل المدينة (اختياري)" : "Enter your city (optional)",
    companyName: ar ? "اسم الشركة" : "Company Name",
    companyNamePlaceholder: ar ? "أدخل اسم الشركة (اختياري)" : "Enter your company name (optional)",
    country: ar ? "الدولة" : "Country",
    countryPlaceholder: ar ? "اختر دولة" : "Select a country",
    email: ar ? "البريد الإلكتروني" : "Email",
    emailPlaceholder: "name@company.com",
    errorDescription: ar
      ? "راجع الحقول المحددة وحاول مرة أخرى."
      : "Review the highlighted fields and try again.",
    errorTitle: ar ? "تعذر إرسال طلبك" : "We couldn’t send your request",
    fullName: ar ? "الاسم الكامل" : "Full Name",
    fullNamePlaceholder: ar ? "أدخل اسمك الكامل" : "Enter your full name",
    message: ar ? "الرسالة" : "Message",
    messageHelp: ar ? "استخدم 20 حرفًا على الأقل." : "Use at least 20 characters.",
    messagePlaceholder: ar
      ? "أخبرنا بما تحتاج إلى المساعدة فيه"
      : "Tell us what you need help with",
    phone: ar ? "رقم الهاتف" : "Phone Number",
    phonePlaceholder: ar ? "أدخل رقم الهاتف (اختياري)" : "Enter your phone number (optional)",
    requestType: ar ? "نوع الطلب" : "Request Type",
    requestTypePlaceholder: ar ? "اختر نوع الطلب" : "Select a request type",
    required: ar ? "مطلوب" : "Required",
    submit: ar ? "إرسال الطلب" : "Send Request",
    submitting: ar ? "جارٍ إرسال الطلب…" : "Sending Request…",
    successDescription: ar
      ? "شكرًا لك. أصبح طلبك جاهزًا للمراجعة."
      : "Thank you. Your request is ready for review.",
    successTitle: ar ? "تم إرسال طلبك" : "Your request was sent",
    unavailableDescription: ar
      ? "يرجى المحاولة بعد نشر نوع طلب نشط."
      : "Please try again after an active request type is published.",
    unavailableTitle: ar ? "أنواع الطلبات غير متاحة" : "Request types are not available"
  };
}

// Older page snapshots keep their authored values. Use the shorter copy only
// for exact matches to the original starter text, separately for each locale.
const messageGuidance = {
  en: {
    privacyNotice: "Leave out passwords, verification codes and confidential project details.",
    previousNotice:
      "Keep your account safe. Leave passwords, verification codes and private project details out of your message.",
    cards: [
      {
        id: "stored-first",
        title: "Your goal",
        description: "Which task or project do you want to manage?",
        previous: "Tell us what you want to do, such as assigning tasks or tracking a project."
      },
      {
        id: "bilingual",
        title: "Team size",
        description: "For a quote, include the number of users.",
        previous: "For a quote, tell us how many people will use Taskedin."
      },
      {
        id: "validated",
        title: "A demo for your team",
        description: "Which workflow would you like to see?",
        previous:
          "Which workflow would you like to see, from a meeting decision to a completed task?"
      },
      {
        id: "staff-access",
        title: "Where you need help",
        description: "Name the screen or tool you’re using.",
        previous: "Name the screen or tool, such as the task list or project dashboard."
      },
      {
        id: "accessible",
        title: "What happened",
        description: "Share your last step and any error message.",
        previous: "Describe your last step and any error message you saw."
      },
      {
        id: "queue-ready",
        title: "How to reach you",
        description: "Confirm your email and preferred language.",
        previous: "Check your work email so we can follow up in Arabic or English."
      }
    ]
  },
  ar: {
    privacyNotice: "لا تذكر كلمات المرور أو رموز التحقق أو تفاصيل المشاريع السرية.",
    previousNotice:
      "لحماية حسابك، لا تكتب كلمة المرور أو رموز التحقق أو معلومات مشروعاتك السرية في الرسالة.",
    cards: [
      {
        id: "stored-first",
        title: "هدفك من استخدام تاسكدين",
        description: "ما المهمة أو المشروع الذي تريد إدارته؟",
        previous: "اشرح ما تريد إنجازه، مثل توزيع المهام أو متابعة تقدّم مشروع."
      },
      {
        id: "bilingual",
        title: "حجم الفريق",
        description: "لعرض السعر، حدّد عدد المستخدمين.",
        previous: "لطلب عرض سعر، حدّد عدد الأشخاص الذين سيستخدمون تاسكدين."
      },
      {
        id: "validated",
        title: "عرض عملي لفريقك",
        description: "ما الخطوات التي تودّ مشاهدتها؟",
        previous: "ما الخطوات التي تودّ مشاهدتها؟ مثل تحويل قرارات اجتماع إلى مهام ومتابعة تنفيذها."
      },
      {
        id: "staff-access",
        title: "مكان المشكلة",
        description: "اذكر اسم الشاشة أو الأداة.",
        previous: "اذكر اسم الشاشة أو الأداة، مثل قائمة المهام أو لوحة متابعة المشروع."
      },
      {
        id: "accessible",
        title: "ما الذي حدث؟",
        description: "صف آخر خطوة ورسالة الخطأ إن ظهرت.",
        previous: "صف آخر خطوة نفّذتها وانقل رسالة الخطأ إن ظهرت."
      },
      {
        id: "queue-ready",
        title: "متابعة طلبك",
        description: "راجع بريدك وحدّد لغة الرد المفضّلة.",
        previous: "راجع بريد العمل واذكر إن كنت تفضّل المتابعة بالعربية أو الإنجليزية."
      }
    ]
  }
} as const;

export function defaultServiceRequestGuidance(language: SupportedLanguage) {
  const { cards, privacyNotice } = messageGuidance[language];
  return {
    cards: cards.map(({ id, title, description }) => ({ id, title, description })),
    privacyNotice
  };
}

export function serviceRequestTip(
  language: SupportedLanguage,
  id: string,
  title: string,
  description: string
) {
  const original = messageGuidance[language].cards.find(
    (card) => card.id === id && card.title === title && card.previous === description
  );
  return original?.description ?? description;
}

export function serviceRequestPrivacy(language: SupportedLanguage, notice: string) {
  const { previousNotice, privacyNotice } = messageGuidance[language];
  return notice === previousNotice ? privacyNotice : notice;
}
