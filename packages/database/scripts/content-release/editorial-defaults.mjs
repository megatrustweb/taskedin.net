/** Editorial defaults for the one-time transfer. Only replace known missing values. */
import { check } from "./contract.mjs";

const labels = {
  app_store_links: "روابط متاجر التطبيقات",
  feature_listing: "قائمة المزايا",
  cards_grid: "شبكة البطاقات",
  service_request_form: "نموذج طلب الخدمة",
  faq_accordion: "الأسئلة الشائعة",
  blog_listing: "قائمة المقالات",
  hero: "واجهة الصفحة",
  pricing_plans: "خطط الاشتراك",
  our_platforms: "المنصات المتاحة",
  cta_banner: "شريط الدعوة إلى الإجراء",
  feature_detail_hero: "مقدمة الميزة",
  policy_rich_text: "نص السياسة",
  company_profile_download: "تنزيل الملف التعريفي للشركة",
  comparison_table: "جدول المقارنة",
  pricing_teaser: "نظرة على الأسعار",
  benefits: "الفوائد",
  blog_post_content: "محتوى المقال",
  how_it_works: "خطوات الاستخدام",
  contact_info: "بيانات التواصل",
  onboarding_videos: "مقاطع البدء",
  media_gallery: "معرض الوسائط",
  rich_text: "نص منسّق",
  logo_grid: "شبكة الشعارات",
  problem_solved: "المشكلة والحل",
  inner_hero: "مقدمة الصفحة الداخلية"
};

const outcomes = {
  ownership: ["مسؤول واضح لكل مهمة", "A named owner"],
  visibility: ["حالة العمل في مكان واحد", "A shared view of progress"],
  "follow-up": ["خطوة تالية لكل قرار", "A next step for each decision"],
  decisions: ["تقارير تدعم القرار", "Decisions informed by reports"]
};

const draftArticle = {
  Ar: [
    "تسليم التغطية الإخبارية بين الفرق",
    "عند انتهاء المناوبة، دوّن آخر معلومة تحقّق منها الفريق، وأرفق رابط المصدر، وحدّد السؤال الذي ما زال مفتوحًا.",
    "قبل التسليم، اتفق مع الفريق التالي على مسؤول متابعة كل مصدر وموعد التحديث بالتوقيت المحلي. احتفظ بملاحظات التحقق منفصلة عن النص الجاهز للنشر."
  ],
  En: [
    "Handing over a developing story",
    "At the end of a shift, record the last verified fact, link its source and flag the question that remains open.",
    "Agree who will contact each source on the next shift. Include the time zone for the next update and keep verification notes separate from copy ready for publication."
  ]
};

const needsCopy = (value) => typeof value === "string" && /\bTBD\b/iu.test(value);
const legacyNote = (value) => needsCopy(value) && /local development placeholder/iu.test(value);

function completeArticles(data) {
  const drafts = new Set(
    data.Page.filter((p) => p.slugEn === "new-blog" && p.status === "DRAFT").map((p) => p.id)
  );
  for (const locale of ["Ar", "En"]) {
    const key = locale === "Ar" ? "contentAr" : "contentEn";
    for (const row of data.PageWidget.filter((w) => drafts.has(w.pageId))) {
      const copy = row[key];
      const [heading, intro, body] = draftArticle[locale];
      if (legacyNote(copy?.html))
        copy.html = "<h2>" + heading + "</h2><p>" + intro + "</p><p>" + body + "</p>";
      if (legacyNote(copy?.description) || copy?.description === "مقال محلي تجريبي.")
        copy.description = intro;
    }
    for (const post of data.BlogPost) {
      if (
        !legacyNote(post[key]) &&
        !post[key]?.includes("محتوى محلي تجريبي. بانتظار اعتماد مسؤول المحتوى.")
      )
        continue;
      const matches = data.PageWidget.filter(
        (w) => w.pageId === post.pageId && w[key]?.html && !needsCopy(w[key].html)
      );
      check(matches.length === 1, "article-body-needs-review");
      post[key] = matches[0][key].html;
    }
  }
}

// This text explains how to report access issues. It cannot set contractual terms.
function completeDelivery(data) {
  const draft = data.Page.find((p) => p.slugEn === "delivery-policy" && p.status === "DRAFT");
  if (!draft) return;
  for (const w of data.PageWidget.filter((w) => w.pageId === draft.id)) {
    if (needsCopy(w.contentEn?.missingDateLabel)) {
      w.contentEn.missingDateLabel = "Under review";
      if (w.contentAr?.missingDateLabel === "غير محدد")
        w.contentAr.missingDateLabel = "قيد المراجعة";
    }
    if (needsCopy(w.contentAr?.html))
      w.contentAr.html =
        "<h2>متابعة الوصول إلى حسابك</h2><p>إذا لم تجد دعوة الانضمام، راجع عنوان البريد الذي استخدمته ومجلد الرسائل غير المرغوب فيها. تأكد مع مسؤول مساحة العمل من إرسال الدعوة إلى العنوان الصحيح.</p><h2>طلب المساعدة</h2><p>عند التواصل مع الدعم، اذكر وقت المحاولة ونص الخطأ الذي ظهر لك. لا ترسل كلمة المرور أو رموز التحقق.</p>";
    if (needsCopy(w.contentEn?.html))
      w.contentEn.html =
        "<h2>Checking access to your account</h2><p>If an invitation is missing, check the address you used and your spam folder. Ask your workspace administrator to confirm the invitation went to the right address.</p><h2>Getting help</h2><p>When contacting support, include the time of the attempt and the error message. Never share your password or verification codes.</p>";
  }
}

export function completeEditorialDefaults(data) {
  for (const def of data.WidgetDefinition) {
    if (needsCopy(def.nameAr) && Object.hasOwn(labels, def.key)) def.nameAr = labels[def.key];
  }
  for (const brand of data.BrandingSettings) {
    const contacts = brand.contactDisplayValues;
    for (const key of ["address", "whatsapp"]) if (needsCopy(contacts?.[key])) delete contacts[key];
    if (brand.brandAssetAltTextEn === "Local development placeholder brand asset")
      brand.brandAssetAltTextEn = "Taskedin logo";
  }
  for (const obj of [
    ...data.ExternalLink.map((r) => r.metadata),
    ...data.Page.map((r) => r.contentFlags)
  ]) {
    if (legacyNote(obj?.note)) delete obj.note;
  }
  for (const w of [...data.PageWidget, ...data.TemplateSection, ...data.BlockDefinition]) {
    for (const [i, c] of [
      w.contentAr ?? w.defaultContentAr,
      w.contentEn ?? w.defaultContentEn
    ].entries()) {
      if (c?.mediaAlt === "Taskedin mobile app preview — local development placeholder.")
        c.mediaAlt = "Taskedin mobile app preview";
      if (!Array.isArray(c?.cards_grid)) continue;
      for (const card of c.cards_grid) {
        if (needsCopy(card?.value) && Object.hasOwn(outcomes, card.id))
          card.value = outcomes[card.id][i];
      }
    }
  }
  completeArticles(data);
  completeDelivery(data);
  check(!needsCopy(JSON.stringify(data)), "unresolved-editorial-placeholder");
}
