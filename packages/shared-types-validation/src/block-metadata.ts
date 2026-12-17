// Names describe a visual pattern. Category keeps its existing role as the source page family.
export const blockFamilies = {
  hero: { ar: "المقدمات", en: "Heroes & Introductions" },
  cards: { ar: "البطاقات والشبكات", en: "Cards & Grids" },
  carousel: { ar: "الشرائح والأشرطة", en: "Sliders & Carousels" },
  interactive: { ar: "التبويبات والتفاعل", en: "Tabs & Interactive" },
  media: { ar: "النصوص والوسائط", en: "Text & Media" },
  steps: { ar: "الخطوات والخطوط الزمنية", en: "Steps & Timelines" },
  logos: { ar: "الشعارات والمؤشرات", en: "Logos & Metrics" },
  directory: { ar: "القوائم والأدلة", en: "Listings & Directories" },
  pricing: { ar: "الباقات والمقارنات", en: "Pricing & Comparison" },
  forms: { ar: "النماذج والإجراءات", en: "Forms & Actions" },
  cta: { ar: "دعوات لاتخاذ إجراء", en: "CTA Banners" },
  specialized: { ar: "أقسام متخصصة", en: "Specialized Blocks" }
} as const;

export type BlockFamily = keyof typeof blockFamilies;

export interface BlockMetadata {
  family: BlockFamily;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  previousAr: string;
  previousEn: string;
}

type Entry = readonly [
  key: string,
  family: BlockFamily,
  nameAr: string,
  nameEn: string,
  descriptionAr: string,
  descriptionEn: string,
  previousAr: string,
  previousEn: string
];

// Keep the previous labels as search aliases. These values never supply page content.
// prettier-ignore
const entries: readonly Entry[] = [
  ["home.hero.homeHeroV2", "hero", "مقدمة بأجهزة", "Device Hero", "عنوان وإجراءات فوق عرض أجهزة ممتد بعرض القسم.", "Place a headline and actions above a panoramic device image.", "واجهة الرئيسية — عرض الجهاز", "Home Hero — Device Showcase"],
  ["home.cards_grid.showcaseSlider", "carousel", "شريط بطاقات مصوّرة", "Image Carousel", "بطاقات مرتبطة بالخصائص مع تحكم في التنقل والتشغيل.", "Swipe through feature cards with navigation and playback controls.", "شريط عرض المنتج", "Product Showcase Slider"],
  ["home.cards_grid.featuresWheelV2", "interactive", "عجلة بطاقات", "Card Wheel", "تبديل البطاقة النشطة بالتمرير مع عرض متراص للشاشات الصغيرة.", "Move between linked cards by scrolling.", "المميزات V2", "Features V2"],
  ["home.benefits.mediaSplit", "media", "صورة وقائمة تحقق", "Checklist Split", "وسائط بجوار نقاط تحمل علامات تحقق وإجراء.", "Place a checklist and action alongside an image.", "الفوائد — تقسيم الوسائط", "Benefits — Media Split"],
  ["home.benefits.editorialFeature", "media", "صورة وقائمة مرقمة", "Numbered Split", "قائمة مرتبة وصورة، مع مساحة لمؤشرات اختيارية.", "Pair an image with numbered points and optional metrics.", "ميزة تحريرية", "Editorial Feature"],
  ["home.feature_listing.capabilityColumns", "interactive", "أعمدة بطاقات متوسعة", "Expanding Cards", "أعمدة تظهر تفاصيل بطاقة الخاصية المختارة من السجل المرتبط.", "Expand columns to show details from selected feature pages.", "أعمدة القدرات", "Capability Columns"],
  ["home.feature_listing.useCasesSlider", "carousel", "شريط صور خلفية", "Backdrop Carousel", "بطاقات عريضة متتابعة بنص فوق الصورة وأدوات تنقّل.", "Browse wide cards with text over background images.", "شريط حالات الاستخدام", "Use Cases Slider"],
  ["home.pricing_teaser.default", "pricing", "باقات وعروض", "Plan Offers", "مجموعة باقات مختصرة بوسائل تبديل الفوترة وإظهار العروض عند توافرها.", "Show plan cards with billing options and promotional details.", "لمحة عن الأسعار", "Pricing Teaser"],
  ["home.cards_grid.solutionTabs", "interactive", "تبويبات بشرائح", "Tabbed Slides", "لكل تبويب شرائح بمحتوى وصور ووجهة يمكن تحريرها.", "Group editable image and text slides under tabs.", "تبويبات الحلول", "Solution Tabs"],
  ["home.app_store_links.mobileShowcase", "media", "هاتف ورمز QR", "Phone and QR", "صورة هاتف تفاعلية ونص وزرّا المتجرين وبطاقة مسح.", "Show a phone beside store badges and a download code.", "عرض تطبيق الجوال", "Mobile App Showcase"],
  ["home.logo_grid.integrationsOrbit", "logos", "مدار شعارات", "Logo Orbit", "عناصر موزّعة حول محور بصري مع عنوان وإجراء.", "Arrange logos around a central mark.", "مدار التكاملات", "Integrations Orbit"],
  ["home.logo_grid.default", "logos", "شعارات ومؤشرات", "Logos and Metrics", "شبكة شعارات مع صف مؤشرات قابل للتحرير.", "Pair a grid of logos with a row of metrics.", "شبكة شعارات العملاء", "Customer Logo Grid"],
  ["home.cards_grid.testimonialCarousel", "carousel", "شريط اقتباسات", "Quote Carousel", "شرائح اقتباسات تعرض النص وبيانات صاحب الاقتباس.", "Cycle through quotes with speaker details.", "شريط آراء العملاء", "Testimonials Carousel"],
  ["home.blog_listing.default", "cards", "بطاقات مقالات", "Article Cards", "بطاقات صور وملخصات من المقالات، مع رابط لعرض المزيد.", "Display a short selection of posts and a link to more.", "قائمة مدونة الرئيسية", "Home Blog Listing"],
  ["home.company_profile_download.default", "forms", "شريط تنزيل ملف", "File Download", "هوية بصرية وعنوان ووصف وإجراء تنزيل.", "Display a brand mark, file description and download button.", "تنزيل ملف الشركة", "Company Profile Download"],
  ["home.faq_accordion.default", "directory", "أسئلة بمقدمة جانبية", "Split Accordion", "مجموعة مختارة من الأسئلة مع مقدمة ورابط لعرض المزيد.", "Place selected expandable answers beside a short introduction.", "أسئلة الرئيسية الشائعة", "Home FAQ Accordion"],
  ["home.app_store_links.storeDownload", "media", "عرض أجهزة عريض", "Wide Device View", "عنوان ووصف فوق صورة عريضة للأجهزة مع تأثير ضوئي.", "Display a wide device image over an animated backdrop.", "تنزيل التطبيق من المتاجر", "App Store Download"],
  ["home.cta_banner.default", "cta", "دعوة بقائمة", "List Banner", "عنوان وعناصر مختصرة وعمود إجراءات مع ملاحظة.", "Place a short list and supporting note beside the actions.", "دعوة الإجراء الرئيسية", "Home CTA Banner"],
  ["about.inner_hero.aboutHero", "hero", "مقدمة مقسومة", "Split Hero", "منطقة نص وإجراءات بجوار وسائط مستقلة.", "Place two actions and introductory text beside an image.", "واجهة من نحن", "About Hero"],
  ["about.cards_grid.aboutReasons", "cards", "بطاقات بحافة ملوّنة", "Accent Cards", "شبكة بعمودين على الشاشة الواسعة، مع أيقونة وحافة مميّزة أعلى كل بطاقة.", "Two columns of cards with a colored top edge.", "أسباب اختيار تاسكدإن", "About Reasons"],
  ["about.how_it_works.aboutOriginTimeline", "steps", "خط زمني مصوّر", "Visual Timeline", "تواريخ ومحطات متتابعة يرافق كلًّا منها نص ووسائط.", "Browse dated milestones with images and descriptions.", "الخط الزمني للنشأة", "Origin Timeline"],
  ["about.rich_text.aboutStory", "media", "نص مع خطوات", "Text and Steps", "عمود للنص والنقاط يقابله تسلسل مرتب.", "Place numbered steps beside a paragraph and bullets.", "قصة تاسكدإن", "About Story"],
  ["about.cards_grid.aboutPrinciples", "cards", "شبكة أيقونات", "Icon Grid", "عنوان ونص لكل بطاقة من دون ظل، في ثلاثة أعمدة على الشاشات الواسعة.", "Flat cards with icons, headings and text.", "مبادئ الشركة", "Company Principles"],
  ["about.media_gallery.aboutProductSpotlight", "media", "صورة مع نقاط", "Image Callouts", "صورة بارزة وقائمة نقاط قصيرة وأزرار.", "Pair a large image with callouts and actions.", "تسليط الضوء على المنتج", "Product Spotlight"],
  ["about.cards_grid.aboutCapabilities", "interactive", "أعمدة صور متوسعة", "Expanding Images", "بطاقات قابلة للتوسّع تكشف وصفًا وصورة، مع إجراء عام للمجموعة.", "Expand each column to reveal its image and description.", "قدرات تاسكدإن", "About Capabilities"],
  ["about.cards_grid.aboutResults", "cards", "بطاقات أرقام", "Metric Tiles", "قيمة بارزة وشرح قصير في بطاقات متراصة، مع حالة خالية عند غياب البيانات.", "Highlight metrics with a short caption for each value.", "نتائج تاسكدإن", "About Results"],
  ["about.logo_grid.aboutBrands", "logos", "شريط شعارات", "Logo Strip", "صف متحرّك من الشعارات، مع حالة خالية عند غيابها.", "Display a scrolling row of brand marks.", "العلامات الموثوقة", "Trusted Brands"],
  ["about.cta_banner.aboutCta", "cta", "دعوة بشارات", "Badge Banner", "نص بجوار مجموعة أزرار وشارات قصيرة.", "Pair a message with buttons and supporting badges.", "دعوة إجراء من نحن", "About CTA Banner"],
  ["features_index.inner_hero.featuresIndexHero", "hero", "مقدمة برابط للدليل", "Directory Hero", "عنوان ووسائط اختيارية وزر انتقال إلى دليل البطاقات عندما يكون متاحًا.", "Add an optional preview and a jump to the directory.", "واجهة قائمة المميزات", "Features Index Hero"],
  ["features_index.feature_listing.featuresIndexGrid", "directory", "دليل بطاقات", "Card Directory", "بطاقات ديناميكية للخصائص المنشورة والمسموح بعرضها، مع بحث وتصفية.", "Search and filter published feature cards by category.", "شبكة قائمة المميزات", "Features Index Grid"],
  ["features_index.cta_banner.featuresIndex", "cta", "دعوة بأزرار جانبية", "Side Actions", "لوحة محدّدة الحواف، تضم نصًا وأزرارًا بجانبه على الشاشات الواسعة.", "Place actions beside a message in a tinted panel.", "دعوة إجراء قائمة المميزات", "Features Index CTA"],
  ["feature_detail.feature_detail_hero.featureDetailHero", "hero", "مقدمة بعناصر ثقة", "Trust Hero", "عنوان ووسائط وأزرار وعناصر ثقة يتغيّر توزيعها حسب نمط العرض.", "Arrange text, media, actions and trust items using the selected layout.", "واجهة تفاصيل الميزة", "Feature Detail Hero"],
  ["feature_detail.feature_guide.default", "media", "دليل الميزة", "Feature Guide", "دليل بعناوين وقوائم وصور بين الفقرات وفهرس اختياري.", "Write a guide with headings, lists, images between paragraphs and an optional contents rail.", "نص دليل الميزة", "Feature Guide Body"],
  ["feature_detail.problem_solved.featureDetailProblem", "cards", "شبكة خمس بطاقات", "Five-Card Grid", "خمس بطاقات لكل منها أيقونة وعنوان وشرح.", "Present five short points with an icon and heading for each.", "تحديات الميزة", "Feature Challenges"],
  ["feature_detail.how_it_works.featureDetailProcess", "steps", "خطوات متسلسلة", "Step Sequence", "خمس خطوات، يختلف اتجاه عرضها حسب التخطيط والمساحة.", "Arrange five numbered steps horizontally or vertically.", "خطوات عمل الميزة", "Feature Process"],
  ["feature_detail.benefits.featureDetailBenefits", "cards", "شبكتان مترابطتان", "Paired Grids", "شبكتان تعرضان ست فوائد وستة استخدامات للفرق مع أيقونات.", "Group six benefits and six team use cases in two icon grids.", "فوائد الميزة والفرق", "Feature Benefits and Teams"],
  ["feature_detail.media_gallery.featureDetailMedia", "media", "معرض صور مشروحة", "Captioned Gallery", "ثلاث صور مع وصف لكل منها، في شبكة أو عرض بارز أو تبويبات.", "Show three annotated images in a grid, spotlight or tabs.", "جولة منتج الميزة", "Feature Product Tour"],
  ["feature_detail.feature_listing.featureDetailRelated", "cards", "بطاقات صفحات مرتبطة", "Related Page Cards", "اختيار أربع صفحات خصائص لعرض بطاقاتها، مع إخفاء ما لا يصلح للنشر.", "Choose four feature pages and show the published links.", "المميزات ذات الصلة", "Related Features"],
  ["feature_detail.cta_banner.featureDetailCta", "cta", "دعوة بعناصر ثقة", "Trust Banner", "عنوان ووصف وإجراءات ونقاط ثقة بأيقونات.", "Combine actions with a row of reassuring icon labels.", "دعوة إجراء تفاصيل الميزة", "Feature Detail CTA"],
  ["blog_index.inner_hero.blogsIndexHero", "hero", "مقدمة بصورة جانبية", "Side Image Hero", "نص وصورة أو مساحة بديلة وإجراء رئيسي.", "Place an image beside introductory text and one action.", "واجهة قائمة المدونة", "Blogs Index Hero"],
  ["blog_index.blog_listing.blogsFeatured", "carousel", "مقال مميّز", "Featured Article", "شريط مستقل للمقالات المميّزة يتيح تعديل العنوان وعدد المقالات ونص الرابط.", "Highlight selected posts in a separate article rail.", "المقال المميز", "Featured Article"],
  ["blog_index.blog_listing.blogsIndex", "directory", "شبكة المقالات", "Article Grid", "شبكة مقالات مع بحث وتصنيفات ووسوم وتنقّل بين الصفحات.", "Browse posts by search, category, tag and page.", "قائمة مقالات المدونة", "Blogs Index Listing"],
  ["blog_index.cta_banner.blogsIndexCta", "cta", "دعوة وسطية", "Centered Banner", "عنوان ووصف في المنتصف تليهما إجراءات مرتبطة بوجهات مُدارة.", "Center a wide headline, description and two actions.", "دعوة إجراء المدونة", "Blogs Index CTA"],
  ["blog_post.inner_hero.default", "hero", "غلاف المقال", "Article Cover", "صورة غلاف بجوار العنوان والملخص ومسار التصفح وبيانات النشر.", "Show a cover, headline, summary and publication details.", "واجهة المقال", "Blog Post Hero"],
  ["blog_post.blog_post_content.default", "media", "متن المقال", "Article Body", "نص منسّق وصور بين الفقرات مع فهرس ووسوم ونسخ الرابط حسب الإعدادات.", "Format text, insert images and configure contents, tags and link sharing.", "محتوى المقال", "Blog Post Content"],
  ["pricing.inner_hero.pricingHero", "hero", "مقدمة نصية", "Text Hero", "عنوان رئيسي ووصف وتمهيد اختياري من دون وسائط.", "Show a heading, introduction and optional eyebrow.", "واجهة الأسعار", "Pricing Hero"],
  ["pricing.pricing_plans.pricingPlans", "pricing", "باقات بوحدات", "Modular Plans", "عرض تفصيلي للباقات والوحدات وقائمة المزايا وإجراء الباقة.", "Display modules, features, billing choices and plan actions.", "خطط الأسعار", "Pricing Plans"],
  ["pricing.comparison_table.pricingComparison", "pricing", "جدول مقارنة", "Comparison Table", "مقارنة القيم بين الباقات صفًّا بصف مع تمرير أفقي.", "Compare plan features in a scrollable table.", "مقارنة الأسعار", "Pricing Comparison"],
  ["pricing.how_it_works.pricingExplainer", "steps", "خطوات بأيقونات", "Icon Steps", "كل خطوة تحمل رقمًا وأيقونة وعنوانًا وشرحًا قصيرًا.", "Present numbered steps with a symbol and short explanation.", "شرح الأسعار", "Pricing Explainer"],
  ["pricing.faq_accordion.pricingFaq", "directory", "أسئلة حسب الفئة", "Category Accordion", "إجابات قابلة للفتح من فئة محددة من الأسئلة.", "Show expandable answers from a selected category.", "أسئلة الأسعار الشائعة", "Pricing FAQ"],
  ["pricing.cta_banner.pricingCta", "cta", "شريط إجراءات", "Action Bar", "النص عند طرف والأزرار عند الطرف الآخر، وتتراص على الشاشات الصغيرة.", "Align the message and actions at opposite ends.", "دعوة إجراء الأسعار", "Pricing CTA"],
  ["contact.inner_hero.contactHero", "hero", "مقدمة بنموذج مرتبط", "Form Link Hero", "وصف وصورة، مع إجراء ينتقل إلى النموذج داخل الصفحة.", "Introduce a form with a visual and a jump link.", "واجهة التواصل", "Contact Hero"],
  ["contact.contact_info.contactDetails", "forms", "بطاقات التواصل", "Contact Cards", "بيانات اتصال قابلة للنقر، وشريط للدعم وقنوات التواصل.", "Present contact methods, support and social links.", "بيانات التواصل", "Contact Details"],
  ["contact.service_request_form.contactServiceRequest", "forms", "نموذج طلب", "Request Form", "حقول طلب منظّمة مع رسائل النجاح والخطأ ومعلومات مساندة.", "Collect requests with an information panel and feedback messages.", "نموذج طلب الخدمة", "Service Request Form"],
  ["contact.cards_grid.contactHelpPaths", "cards", "بطاقات روابط", "Link Cards", "بطاقات توجيه مختصرة بأيقونة ونص ووجهة لكل بطاقة.", "Give each card an icon, short explanation and destination.", "مسارات المساعدة", "Contact Help Paths"],
  ["faq.inner_hero.faqsHero", "hero", "مقدمة بلوحة حالة", "Status Panel Hero", "نص بجوار نموذج توضيحي للوحة فيها مؤشرات وصفوف.", "Pair introductory text with a decorative status panel.", "واجهة الأسئلة الشائعة", "FAQ Hero"],
  ["faq.faq_accordion.faqsDirectory", "directory", "دليل أسئلة", "Question Directory", "بحث وتصنيفات وعدّاد نتائج وإجابات قابلة للفتح وروابط ذات صلة.", "Search and filter collapsible answers by category.", "دليل الأسئلة الشائعة", "FAQ Directory"],
  ["faq.cards_grid.faqsNextSteps", "cards", "بطاقات إجراءات", "Action Cards", "بطاقات تختصر الخطوة التالية وتتيح اختيار وجهة لكل عنصر.", "Give each icon card a separate action.", "الخطوات التالية للأسئلة", "FAQ Next Steps"],
  ["faq.cta_banner.faqsCta", "cta", "دعوة متباينة", "Contrast Banner", "عنوان ووصف مختصر فوق إجراءين متباينين.", "Show a short message above two contrasting actions.", "دعوة إجراء الأسئلة", "FAQ CTA"],
  ["onboarding.inner_hero.onboardingHero", "hero", "مقدمة بمشغّل", "Player Hero", "وسائط بجوار النص مع رسم مشغّل بديل عند غياب الصورة.", "Pair text with a media preview or a player illustration.", "واجهة دليل الاستخدام", "Onboarding Hero"],
  ["onboarding.cards_grid.onboardingLearningPath", "steps", "مسار بطاقات", "Card Path", "تسلسل بصري من بطاقات مرقّمة مع رمز ونص في كل بطاقة.", "Lead readers through a sequence of numbered icon cards.", "مسار التعلم", "Learning Path"],
  ["onboarding.onboarding_videos.onboardingLibrary", "directory", "مكتبة فيديو", "Video Library", "فيديو بارز، فئات وبحث ونتائج وحالات فارغة داخل القسم نفسه.", "Combine a featured video with a searchable catalog.", "مكتبة دليل الاستخدام", "Onboarding Library"],
  ["onboarding.cta_banner.onboardingCta", "cta", "دعوة متدرّجة", "Gradient Banner", "عنوان ووصف وأزرار بخلفية متدرّجة ودوائر زخرفية.", "Center text and buttons on a gradient with decorative rings.", "دعوة إجراء دليل الاستخدام", "Onboarding CTA"],
  ["policy.inner_hero.policyHero", "hero", "مقدمة بتواريخ", "Dated Hero", "عنوان ومسار تنقّل وبيانات اللغة وتواريخ السريان والتحديث.", "Display breadcrumbs, language, effective date and last update.", "واجهة السياسة", "Policy Hero"],
  ["policy.policy_rich_text.policyDocument", "media", "مستند بفهرس", "Indexed Document", "محتوى منسّق وعناوين وفهرس وحالة اعتماد، مع نص مستقل لكل لغة.", "Format a document with a contents panel and optional notice.", "مستند السياسة", "Policy Document"],
  ["policy.cards_grid.policyRelated", "cards", "روابط بأسهم", "Arrow Links", "مجموعة بطاقات للانتقال إلى صفحات داخلية ذات صلة.", "Show internal page links with directional arrows.", "السياسات ذات الصلة", "Related Policies"],
  ["policy.cta_banner.policyCta", "cta", "دعوة بزر واحد", "Single Action", "عنوان ووصف وإجراء واحد ضمن لوحة ذات إطار.", "Place one action beside a title and description.", "دعوة إجراء السياسة", "Policy CTA"],
  ["not_found.status_message.default", "specialized", "رسالة حالة", "Status Message", "رمز أو تسمية حالة وعنوان ووصف ووجهة رجوع.", "Display a status, explanation and return link.", "حالة الصفحة غير الموجودة", "Not Found Status"],
  ["global.custom_code.sandboxed", "specialized", "كود معزول", "Code Embed", "مساحة معزولة لمحتوى HTML وCSS وJavaScript وفق ضوابط النظام.", "Run approved HTML, CSS and JavaScript in an isolated frame.", "HTML / CSS / JavaScript مخصص", "Custom HTML / CSS / JavaScript"]
];

export const blockMetadata: Readonly<Record<string, BlockMetadata>> = Object.fromEntries(
  entries.map(
    ([key, family, nameAr, nameEn, descriptionAr, descriptionEn, previousAr, previousEn]) => [
      key,
      { family, nameAr, nameEn, descriptionAr, descriptionEn, previousAr, previousEn }
    ]
  )
);

export function getBlockMetadata(key: string): BlockMetadata | undefined {
  return Object.hasOwn(blockMetadata, key) ? blockMetadata[key] : undefined;
}
