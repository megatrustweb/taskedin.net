import { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import type { PublicBlogQueryDto } from "./dto/public.dto.js";

// Normalization is symmetric. PostgreSQL performs the same substitutions on
// visible text and on bound search terms. Keep words literal, even "%" and "_"
// are separators and can never become LIKE patterns.
export function arabicTerms(value: string) {
  return [
    ...new Set(
      value
        .normalize("NFKC")
        .replace(/\u0640|\p{M}/gu, "")
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
    )
  ];
}

function fold(source: Prisma.Sql) {
  return Prisma.sql`translate(
    lower(normalize(${source}, NFKC)),
    'أإآٱىئؤة٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹ـًٌٍَُِّْٰٕٖٜٟٓٔٗ٘ٙٚٛٝٞ',
    'ااااييوه01234567890123456789'
  )`;
}

// Only active article content is searchable. Search rendered fields rather
// than serialised JSON (media ids, link targets or other locale data).
const visibleBody = Prisma.sql`(
  SELECT string_agg(concat_ws(' ', w."contentAr"->>'heading', w."contentAr"->>'html',
    (
      SELECT string_agg(concat_ws(' ',f->>'caption', f->>'html', (
        SELECT string_agg(companion->>'caption', ' ')
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(f->'companions')='array'
          THEN f->'companions' ELSE '[]'::jsonb END) companion
      )), ' ')
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(w."contentAr"->'figures')='array'
        THEN w."contentAr"->'figures' ELSE '[]'::jsonb END) f
    )), ' ')
  FROM "PageWidget" w
  JOIN "WidgetDefinition" d ON d.id = w."widgetDefinitionId"
  WHERE w."pageId" = b."pageId" AND w.status = 'ACTIVE'
    AND d.status = 'ACTIVE' AND d.key = 'blog_post_content'
)`;

const searchableText = fold(Prisma.sql`regexp_replace(concat_ws(' ',
  b."titleAr", b."excerptAr", b."authorNameAr", c."nameAr",
  (SELECT string_agg(t."nameAr",' ') FROM "BlogPostTag" bt
     JOIN "BlogTag" t ON bt."tagId"=t.id WHERE bt."blogPostId"=b.id),
  CASE WHEN b."pageId" IS NULL THEN b."contentAr" ELSE ${visibleBody} END
), '<[^>]*>', ' ', 'g')`);

type SearchPage = { ids: string[]; total: number };

export async function arabicArticlePage(
  db: Pick<PrismaService, "$queryRaw">,
  query: PublicBlogQueryDto,
  reachablePageIds: string[]
): Promise<SearchPage> {
  const terms = arabicTerms(query.q ?? "");
  if (!terms.length) return { ids: [], total: 0 };
  const conditions = [
    Prisma.sql`b.status='PUBLISHED'`,
    Prisma.sql`(b."pageId" IS NULL OR b."pageId"=ANY(${reachablePageIds}::text[]))`
  ];
  if (query.pageId) conditions.push(Prisma.sql`b."pageId"=${query.pageId}`);
  if (query.ids?.length) conditions.push(Prisma.sql`b.id=ANY(${query.ids}::text[])`);
  if (query.category?.trim()) conditions.push(Prisma.sql`c."slugAr"=${query.category.trim()}`);
  if (query.tag?.trim())
    conditions.push(Prisma.sql`EXISTS(
    SELECT 1 FROM "BlogPostTag" bt JOIN "BlogTag" t ON t.id=bt."tagId"
    WHERE bt."blogPostId"=b.id AND t."slugAr"=${query.tag.trim()}
  )`);
  const selectedOrder = query.ids?.length
    ? Prisma.sql`array_position(${query.ids}::text[], id),`
    : Prisma.empty;
  // Keep each document inside the database, even for very broad searches.
  // Count and clamp the page on one snapshot, then project only that page's cards.
  const [result] = await db.$queryRaw<SearchPage[]>(Prisma.sql`
    WITH matches AS (
      SELECT b.id, b."publishedAt", b."updatedAt"
      FROM "BlogPost" b LEFT JOIN "BlogCategory" c ON c.id=b."categoryId"
      WHERE ${Prisma.join(conditions, " AND ")}
        AND (SELECT bool_and(strpos(doc.body, ${fold(Prisma.sql`term`)})>0)
          FROM (SELECT ${searchableText} AS body OFFSET 0) doc
          CROSS JOIN unnest(${terms}::text[]) term)
    ), totals AS (SELECT count(*)::int AS total FROM matches)
    SELECT total, ARRAY(SELECT id FROM matches ORDER BY ${selectedOrder} "publishedAt" DESC, "updatedAt" DESC, id
      LIMIT ${query.pageSize}
      OFFSET (SELECT LEAST(${query.page}-1, GREATEST(total-1,0)/${query.pageSize})*${query.pageSize} FROM totals)
    ) AS ids FROM totals
  `);
  return result ?? { ids: [], total: 0 };
}
