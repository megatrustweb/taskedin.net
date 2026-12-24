-- Register the Block only. Existing templates and pages are independent editorial snapshots.
INSERT INTO "BlockDefinition"
  ("id", "key", "nameAr", "nameEn", "descriptionAr", "descriptionEn", "category",
   "styleKey", "widgetDefinitionId", "defaultContentAr", "defaultContentEn", "defaultConfig", "updatedAt")
SELECT gen_random_uuid()::text, 'blog_post.blog_listing.blogsRelated',
       'مقالات ذات صلة', 'Related Articles',
       'ثلاث بطاقات لمقالات منشورة، مع أولوية للتصنيف والوسوم المشتركة.',
       'Show three published articles, prioritizing shared categories and tags.',
       'blog_post', 'blogsRelated', renderer."id",
       '{"title":"مقالات ذات صلة","readMoreLabel":"اقرأ المزيد"}'::jsonb,
       '{"title":"Related articles","readMoreLabel":"Read more"}'::jsonb,
       '{"presentation":{"widgetKey":"blog_listing","preset":"blogsRelated","layout":"default","alignment":"start","background":"soft","motion":"none"}}'::jsonb,
       CURRENT_TIMESTAMP
FROM "WidgetDefinition" AS renderer WHERE renderer."key" = 'blog_listing'
ON CONFLICT ("key") DO NOTHING;
