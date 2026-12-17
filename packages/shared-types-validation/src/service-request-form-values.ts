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
