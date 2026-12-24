import { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";
import { blogCardSelect } from "./blog-card-fields.js";

type Article = Prisma.BlogPostGetPayload<{ select: ReturnType<typeof blogCardSelect> }>;

// Rank across all eligible posts before limiting. A category and a tag together
// beat either alone. Zero matches naturally fill remaining slots by recency.
export async function relatedArticles(
  db: Pick<PrismaService, "$queryRaw" | "blogPost">,
  current: Article,
  reachablePageIds: string[]
) {
  if (!current.pageId || current.page?.purpose !== "BLOG_POST") return [];
  const tagIds = current.tags.map(({ tag }) => tag.id);
  const ranked = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH candidates AS (
      SELECT post.id, post."publishedAt",
             COALESCE(post."categoryId" = ${current.category?.id ?? null}::text, false) AS same_category,
             count(link."tagId") AS shared_tags
      FROM "BlogPost" post
      JOIN "Page" page ON page.id = post."pageId"
      LEFT JOIN "BlogPostTag" link ON link."blogPostId" = post.id AND link."tagId" = ANY(${tagIds}::text[])
      WHERE post.status = 'PUBLISHED' AND page.status = 'PUBLISHED' AND page.purpose = 'BLOG_POST'
        AND post.id <> ${current.id} AND page.id <> ${current.pageId}
        AND page.id = ANY(${reachablePageIds}::text[])
      GROUP BY post.id
    )
    SELECT id FROM candidates
    ORDER BY (same_category AND shared_tags > 0) DESC,
             (shared_tags + same_category::int) DESC, "publishedAt" DESC NULLS LAST, id
    LIMIT 3
  `);
  if (!ranked.length) return [];
  // Recheck visibility when hydrating the ranked IDs. Fetch card fields only.
  const cards = await db.blogPost.findMany({
    where: {
      id: { in: ranked.map(({ id }) => id), not: current.id },
      status: "PUBLISHED",
      pageId: { in: reachablePageIds, not: current.pageId },
      page: { is: { purpose: "BLOG_POST", status: "PUBLISHED" } }
    },
    select: blogCardSelect(),
    take: 3
  });
  const byId = new Map(cards.map((card) => [card.id, card]));
  return ranked.flatMap(({ id }) => byId.get(id) ?? []);
}
