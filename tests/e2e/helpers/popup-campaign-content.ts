import type {
  PopupCampaignKind,
  PopupCampaignWrite,
  PopupLeadFormLabels
} from "@taskedin/shared-types-validation";

export interface PopupFixtureContentOptions {
  leadLabels?: { ar: PopupLeadFormLabels; en: PopupLeadFormLabels };
  delayMs?: number;
  kind?: PopupCampaignKind;
  priority?: number;
}

export function buildPopupFixtureInput(
  options: PopupFixtureContentOptions,
  marker: string,
  targetMode: "ALL_PAGES" | "SELECTED_PAGES",
  targetPageIds: string[],
  ctaPageId: string,
  mediaId: string
): PopupCampaignWrite {
  const common = {
    kind: options.kind ?? "OFFER",
    nameAr: `اختبار نافذة ${marker}`,
    nameEn: `E2E Popup ${marker}`,
    targetMode,
    targetPageIds: targetMode === "SELECTED_PAGES" ? targetPageIds : [],
    priority: options.priority ?? 500,
    delayMs: options.delayMs ?? 0,
    config: {
      destination: null,
      openInNewTab: false,
      closeOnBackdrop: true as const,
      closeOnEscape: true as const
    },
    sharedMediaId: mediaId,
    mediaIdAr: null,
    mediaIdEn: null
  };
  if (common.kind === "CONTACT_FORM") {
    return {
      ...common,
      kind: "CONTACT_FORM",
      contentAr: contactContent(marker, "ar", options.leadLabels?.ar),
      contentEn: contactContent(marker, "en", options.leadLabels?.en)
    };
  }
  return {
    ...common,
    kind: "OFFER",
    contentAr: offerContent(marker, "ar"),
    contentEn: offerContent(marker, "en"),
    config: { ...common.config, destination: { kind: "page", pageId: ctaPageId } }
  };
}

function offerContent(marker: string, language: "ar" | "en") {
  const ar = language === "ar";
  return {
    headline: ar
      ? `عرض <highlight>${marker}</highlight>`
      : `A <highlight>${marker}</highlight> offer`,
    description: ar
      ? "وصف اختبار آمن للنافذة الترويجية."
      : "Safe promotional popup acceptance-test description.",
    benefits: [
      { id: "e2e_benefit", text: ar ? "ميزة اختبار عربية" : "English acceptance-test benefit" }
    ],
    ctaLabel: ar ? "عرض الصفحة" : "View page",
    dismissLabel: ar ? "عدم الإظهار مرة أخرى" : "Don't show again",
    closeLabel: ar ? "إغلاق النافذة" : "Close popup",
    imageAlt: ar ? "صورة عرض اختبارية" : "Acceptance-test offer image"
  };
}

function contactContent(
  marker: string,
  language: "ar" | "en",
  formLabels = fixtureContactLabels(language)
) {
  const ar = language === "ar";
  return {
    headline: ar
      ? `تواصل <highlight>${marker}</highlight>`
      : `Contact <highlight>${marker}</highlight>`,
    description: ar ? "أرسل تفاصيل طلب الاختبار." : "Send the acceptance-test request details.",
    dismissLabel: ar ? "عدم الإظهار مرة أخرى" : "Don't show again",
    closeLabel: ar ? "إغلاق النموذج" : "Close contact form",
    imageAlt: ar ? "صورة نموذج التواصل" : "Contact form image",
    formLabels
  };
}

function fixtureContactLabels(language: "ar" | "en"): PopupLeadFormLabels {
  const ar = language === "ar";
  return {
    version: 1,
    firstName: ar ? "الاسم الأول" : "First name",
    firstNamePlaceholder: ar ? "أدخل الاسم الأول" : "Enter your first name",
    lastName: ar ? "اسم العائلة" : "Last name",
    lastNamePlaceholder: ar ? "أدخل اسم العائلة" : "Enter your last name",
    phone: ar ? "رقم الهاتف" : "Phone number",
    phonePlaceholder: ar ? "أدخل رقم الهاتف" : "Enter your phone number",
    email: ar ? "البريد الإلكتروني" : "Email",
    emailPlaceholder: "name@company.com",
    companyName: ar ? "اسم الشركة" : "Company name",
    companyNamePlaceholder: ar ? "أدخل اسم الشركة" : "Enter your company name",
    role: ar ? "المسمى الوظيفي" : "Role",
    rolePlaceholder: ar ? "أدخل المسمى الوظيفي" : "Enter your role",
    required: ar ? "مطلوب" : "Required",
    submit: ar ? "إرسال البيانات" : "Send details",
    submitting: ar ? "جارٍ إرسال البيانات…" : "Sending details…",
    successTitle: ar ? "تم إرسال بياناتك" : "Details sent",
    successDescription: ar
      ? "شكرًا لك. أصبحت بياناتك جاهزة للمراجعة."
      : "Thank you. Your details are ready for review.",
    errorTitle: ar ? "تعذر إرسال بياناتك" : "We couldn’t send your details",
    errorDescription: ar
      ? "راجع الحقول المحددة وحاول مرة أخرى."
      : "Review the highlighted fields and try again."
  };
}
