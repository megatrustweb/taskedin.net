import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

// Only the disposable browser database needs a long article for real anchor navigation.
const target = new URL(process.env.DATABASE_URL);
if (
  process.argv[2] !== "--disposable-fixture" ||
  process.env.APP_ENV !== "development" ||
  process.env.QUEUE_PREFIX !== "taskedin-browser" ||
  target.protocol !== "postgresql:" ||
  !["127.0.0.1", "localhost"].includes(target.hostname) ||
  target.pathname !== "/taskedin_browser_test" ||
  target.search !== "?schema=public"
) {
  throw new Error("The article fixture requires the isolated browser test database.");
}

const article = {
  ar: [
    "<h2>تسليم الخبر بين ورديتين</h2>",
    "<p>قبل انتهاء الوردية، يكتب المحرر ملخصًا لما تأكد منه، ويضع رابط المصدر بجوار كل معلومة. يراجع الزميل الذي يستلم المتابعة آخر نسخة منشورة ويقارنها بالملاحظات.</p>",
    "<h2>مراجعة التفاصيل الجديدة</h2>",
    "<p>يسجل الفريق توقيت آخر اتصال والمنطقة الزمنية للمصدر. إذا اختلفت الأرقام في تقريرين، يحتفظ المحرر بالنسختين ويطلب توضيحًا قبل تحديث الخبر.</p>",
    "<h2>تحديث النسخة المنشورة</h2>",
    "<p>يقرأ محرر آخر العنوان والمتن معًا للتأكد من اتساقهما. بعد النشر يضيف الفريق وقت التحديث إلى سجل المتابعة ويحدد من سيراجع الردود القادمة.</p>"
  ].join(""),
  en: [
    "<h2>Handing over a developing story</h2>",
    "<p>At the end of a shift, the reporter leaves a short account of the confirmed facts. The next editor can open the linked sources, compare them with the published story and identify the questions still awaiting a response.</p>",
    "<h2>Checking a new detail</h2>",
    "<p>Record the time zone alongside each interview time. If two accounts disagree about a figure, keep both records and verify which period each source used before changing the story.</p>",
    "<h2>Publishing the update</h2>",
    "<p>A second editor checks the headline against the revised copy. Once the update is live, the team records when it appeared and assigns someone to follow up on the remaining questions.</p>"
  ].join("")
};

const db = new PrismaClient();
try {
  await db.$transaction(async (tx) => {
    const posts = await tx.blogPost.findMany({
      where: { slugEn: "local-validation-readiness" },
      select: { id: true, pageId: true, seoJson: true }
    });
    const [post] = posts;
    if (posts.length !== 1 || !post.pageId || post.seoJson?.localPlaceholder !== true) {
      throw new Error("Expected a single seeded article.");
    }
    const sections = await tx.pageWidget.findMany({
      where: { pageId: post.pageId, widgetDefinition: { key: "blog_post_content" } },
      select: { id: true, contentAr: true, contentEn: true }
    });
    const [section] = sections;
    const seededAr =
      "<p>نظرة على تدفقات العمل والأدوات والممارسات التي تحافظ على تنسيق فرق الأخبار العالمية دون التضحية بالسرعة أو الدقة.</p>";
    const seededEn =
      "<p>A look at the workflows, tools, and rituals that keep global reporting teams aligned-without sacrificing speed or accuracy.</p>";
    if (
      sections.length !== 1 ||
      section.contentAr?.html !== seededAr ||
      section.contentEn?.html !== seededEn
    ) {
      throw new Error("Expected the original article body.");
    }
    await tx.pageWidget.update({
      where: { id: section.id },
      data: {
        contentAr: { ...section.contentAr, html: article.ar },
        contentEn: { ...section.contentEn, html: article.en }
      }
    });
    await tx.blogPost.update({
      where: { id: post.id },
      data: { contentAr: article.ar, contentEn: article.en }
    });
  });
} finally {
  await db.$disconnect();
}
