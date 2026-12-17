import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicPageWidget
} from "../../lib/types";
export const bootstrap: PublicBootstrap = {
  defaultLanguage: "en",
  externalLinks: [
    {
      id: "support",
      key: "app_support",
      labelAr: "الدعم",
      labelEn: "Support",
      openInNewTab: true,
      url: "https://example.test/support",
      visibleInAr: true,
      visibleInEn: true
    },
    {
      id: "linkedin",
      key: "linkedin",
      labelAr: "لينكدإن",
      labelEn: "LinkedIn",
      openInNewTab: true,
      url: "https://example.test/linkedin",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [
    {
      altTextAr: "معاينة Taskedin",
      altTextEn: "Taskedin preview",
      height: 320,
      id: "contact-hero-media",
      mimeType: "image/png",
      url: "/uploads/contact-hero.png",
      variants: [],
      width: 520
    }
  ],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

export const collections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: [
    {
      id: "550e8400-e29b-41d4-a716-446655440000",
      key: "sales",
      labelAr: "المبيعات",
      labelEn: "Sales"
    }
  ]
};

export function contactWidget(
  key: "inner_hero" | "contact_info" | "service_request_form" | "cards_grid",
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    config: { ...config, presentation: { preset, widgetKey: key } },
    contentAr,
    contentEn,
    id: `contact-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const helpCardsEn = [
  ["features", "grid", "Explore Features", "View capabilities", "/features"],
  ["pricing", "tag", "View Pricing", "Compare plans", "/pricing"],
  ["onboarding", "play", "Watch Onboarding", "Browse tutorials", "/onboarding"],
  ["faqs", "help", "Read FAQs", "Browse answers", "/faqs"]
].map(([id, iconKey, title, actionLabel, actionLink]) => ({
  actionLabel,
  actionLink,
  description: `${title} description`,
  iconKey,
  id,
  title
}));

const formCopyEn = {
  attachmentLabel: "Attachment",
  attachmentUnavailableLabel: "Attachments are not available yet.",
  cityLabel: "City",
  cityPlaceholder: "Enter city",
  companyNameLabel: "Company Name",
  companyNamePlaceholder: "Enter company",
  countryLabel: "Country",
  countryPlaceholder: "Select a country",
  description: "Complete the required details.",
  emailLabel: "Work Email",
  emailPlaceholder: "name@company.com",
  errorDescription: "Review the highlighted fields.",
  errorTitle: "Could not send",
  eyebrow: "Send Us a Message",
  fullNameLabel: "Full Name",
  fullNamePlaceholder: "Enter your full name",
  messageHelp: "Use at least 20 characters.",
  messageLabel: "Message",
  messagePlaceholder: "Tell us what you need",
  phoneLabel: "Phone",
  phonePlaceholder: "Enter phone",
  privacyNotice: "Privacy notice: TBD — to be provided by the client.",
  requestTypeLabel: "Request Type",
  requestTypePlaceholder: "Select a request type",
  requiredLabel: "Required",
  submitLabel: "Send Request",
  submittingLabel: "Sending Request…",
  successDescription: "Ready for review.",
  successTitle: "Request sent",
  title: "Tell Us How We Can Help",
  trustTitle: "What to Expect",
  unavailableDescription: "Try again after an active request type is published.",
  unavailableTitle: "Request types are not available",
  cards: [
    { description: "Saved before integration.", id: "saved", title: "Stored first" },
    { description: "Bilingual content.", id: "bilingual", title: "Bilingual" }
  ]
};

const formCopyAr = {
  ...formCopyEn,
  attachmentLabel: "المرفق",
  countryLabel: "الدولة",
  description: "أكمل البيانات المطلوبة.",
  eyebrow: "أرسل رسالة",
  fullNameLabel: "الاسم الكامل",
  messageLabel: "الرسالة",
  requestTypeLabel: "نوع الطلب",
  submitLabel: "إرسال الطلب",
  title: "أخبرنا كيف يمكننا مساعدتك"
};

export const widgets: PublicPageWidget[] = [
  contactWidget(
    "inner_hero",
    "contactHero",
    0,
    {
      description: "Ask about Taskedin.",
      eyebrow: "Contact Us",
      mediaAlt: "Taskedin preview",
      primaryCtaLabel: "Send a Message",
      title: "Let’s Start a Conversation"
    },
    {
      description: "اسأل عن Taskedin.",
      eyebrow: "تواصل معنا",
      mediaAlt: "معاينة Taskedin",
      primaryCtaLabel: "أرسل رسالة",
      title: "لنبدأ محادثة"
    },
    { mediaId: "contact-hero-media", primaryCtaLink: "#contact-request" }
  ),
  contactWidget(
    "contact_info",
    "contactDetails",
    1,
    {
      addressLabel: "Office",
      description: "Published channels.",
      emailLabel: "Email",
      eyebrow: "Ways to Reach Us",
      hoursLabel: "Working Hours",
      missingValueLabel: "Details will appear once published.",
      phoneLabel: "Phone",
      socialTitle: "Follow Taskedin",
      supportDescription: "Use the support destination.",
      supportLabel: "Visit Support",
      supportTitle: "Already using Taskedin?",
      title: "Contact Information"
    },
    {
      addressLabel: "المكتب",
      description: "قنوات التواصل المنشورة.",
      emailLabel: "البريد الإلكتروني",
      eyebrow: "طرق التواصل",
      hoursLabel: "ساعات العمل",
      missingValueLabel: "ستظهر البيانات بعد نشرها.",
      phoneLabel: "الهاتف",
      socialTitle: "تابع Taskedin",
      supportDescription: "استخدم وجهة الدعم.",
      supportLabel: "زيارة الدعم",
      supportTitle: "هل تستخدم Taskedin؟",
      title: "بيانات التواصل"
    },
    {
      email: "",
      phone: "",
      socialExternalLinkKeys: ["linkedin", "missing-social"],
      supportExternalLinkKey: "app_support"
    }
  ),
  contactWidget("service_request_form", "contactServiceRequest", 2, formCopyEn, formCopyAr, {
    attachmentsEnabled: false,
    requestTypeSource: "publicActive"
  }),
  contactWidget(
    "cards_grid",
    "contactHelpPaths",
    3,
    {
      cards: helpCardsEn,
      description: "Continue with a useful resource.",
      title: "Need Something Else?"
    },
    {
      cards: helpCardsEn.map((card, index) => ({ ...card, title: `بطاقة ${index + 1}` })),
      description: "تابع إلى مورد مفيد.",
      title: "هل تحتاج إلى شيء آخر؟"
    }
  )
];
