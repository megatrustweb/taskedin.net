import { PrismaClient } from "@taskedin/database/client";

const prisma = new PrismaClient();

type CountRow = { count: bigint };

const checks = [
  {
    label: "page_widgets_without_blocks",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM "PageWidget"
        WHERE "blockDefinitionId" IS NULL
      `
  },
  {
    label: "templates_without_purposes",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM "Template"
        WHERE "purpose" IS NULL
      `
  },
  {
    label: "pages_without_source_templates",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM "Page"
        WHERE "sourceTemplateId" IS NULL
      `
  },
  {
    label: "duplicate_template_section_orderings",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM (
          SELECT "templateId", "ordering"
          FROM "TemplateSection"
          GROUP BY "templateId", "ordering"
          HAVING COUNT(*) > 1
        ) AS duplicates
      `
  },
  {
    label: "invalid_page_template_purposes",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM "Page" AS page
        JOIN "Template" AS template ON template."id" = page."sourceTemplateId"
        WHERE page."purpose" IS DISTINCT FROM template."purpose"
      `
  },
  {
    label: "template_mode_composition_mismatches",
    query: () =>
      prisma.$queryRaw<CountRow[]>`
        SELECT COUNT(*)::BIGINT AS count
        FROM "Page" AS page
        WHERE page."compositionMode" = 'TEMPLATE'
          AND ARRAY(
            SELECT block."key"
            FROM "PageWidget" AS page_widget
            JOIN "BlockDefinition" AS block
              ON block."id" = page_widget."blockDefinitionId"
            WHERE page_widget."pageId" = page."id"
            ORDER BY page_widget."ordering", page_widget."id"
          ) IS DISTINCT FROM ARRAY(
            SELECT block."key"
            FROM "TemplateSection" AS template_section
            JOIN "BlockDefinition" AS block
              ON block."id" = template_section."blockDefinitionId"
            WHERE template_section."templateId" = page."sourceTemplateId"
            ORDER BY template_section."ordering", template_section."id"
          )
      `
  }
] as const;

async function main(): Promise<void> {
  let hasFailures = false;

  for (const check of checks) {
    const rows = await check.query();
    const count = Number(rows[0]?.count ?? 0n);
    console.log(`${check.label}=${count}`);
    hasFailures ||= count !== 0;
  }

  if (hasFailures) {
    process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Page composition verification failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
