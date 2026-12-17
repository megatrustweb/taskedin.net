-- A new technical identity and portable initial defaults. Actual page copy and
-- template upgrades are separate, version-checked CMS operations.
BEGIN;

INSERT INTO "WidgetDefinition"
  ("id", "key", "nameAr", "nameEn", "category", "schema", "defaultConfig", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'feature_guide', 'دليل الميزة', 'Feature Guide', 'content',
   '{"contract":"feature-guide","version":1,"strict":true}', '{"showToc":true,"showCopyLink":true}', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "BlockDefinition"
  ("id", "key", "nameAr", "nameEn", "descriptionAr", "descriptionEn", "category",
   "styleKey", "widgetDefinitionId", "defaultContentAr", "defaultContentEn", "defaultConfig", "updatedAt")
SELECT gen_random_uuid()::text, 'feature_detail.feature_guide.default',
       'دليل الميزة', 'Feature Guide',
       'دليل بعناوين وقوائم وصور بين الفقرات وفهرس اختياري.',
       'Write a guide with headings, lists, images between paragraphs and an optional contents rail.',
       'feature_detail', 'default', renderer."id",
       '{"tocLabel":"في هذا الدليل","html":"<h2>من الطلب إلى مهمة واضحة</h2><p>ابدأ بطلب واحد وصل إلى فريقك. ما النتيجة التي ينتظرها صاحب الطلب؟ اكتبها في عنوان المهمة حتى يعرف المسؤول ما المطلوب تسليمه.</p><h2>خطوات التنفيذ</h2><ol><li>حدّد المسؤول وموعد التسليم.</li><li>أضف الملفات التي سيحتاجها الفريق.</li><li>اتفق على طريقة مراجعة النتيجة قبل إغلاق المهمة.</li></ol>"}'::jsonb,
       '{"tocLabel":"In this guide","html":"<h2>Turn a request into a clear task</h2><p>Pick one request that reached your team this week. What should the requester receive? Use that outcome as the task title so the owner knows what to deliver.</p><h2>Set up the work</h2><ol><li>Choose an owner and a due date.</li><li>Attach the files the team needs.</li><li>Agree on how to review the result before closing the task.</li></ol>"}'::jsonb,
       '{"showToc":true,"showCopyLink":true}'::jsonb, CURRENT_TIMESTAMP
FROM "WidgetDefinition" AS renderer WHERE renderer."key" = 'feature_guide'
ON CONFLICT ("key") DO NOTHING;

COMMIT;
