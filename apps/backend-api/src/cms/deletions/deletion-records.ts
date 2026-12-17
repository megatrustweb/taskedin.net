import type { Destination, ReferenceSubject, Tx } from "./deletion-subject.js";

type Batch = { take: number; orderBy: { id: "asc" }; cursor?: { id: string }; skip?: number };
// Bound the number of content documents kept in memory in each read.
async function batches<T extends { id: string }>(
  load: (args: Batch) => Promise<T[]>,
  visit: (row: T) => void
) {
  let cursor: string | undefined;
  const take = 64;
  for (;;) {
    const rows = await load({
      take,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });
    for (const row of rows) visit(row);
    if (rows.length < take) break;
    cursor = rows[rows.length - 1]!.id;
  }
}

const names = { id: true, nameAr: true, nameEn: true } as const;
const content = { contentAr: true, contentEn: true, config: true } as const;
function named(
  kind: Destination["kind"],
  row: { id: string; nameAr: string; nameEn: string }
): Destination {
  return { kind, id: row.id, titleAr: row.nameAr, titleEn: row.nameEn };
}

export async function scanRecords(
  tx: Tx,
  subject: ReferenceSubject,
  visit: (dest: Destination, permission: string, ...data: unknown[]) => void,
  visitPage: (id: string, ...fields: unknown[]) => void
) {
  await batches(
    (args) =>
      tx.page.findMany({
        ...args,
        select: {
          id: true,
          parentId: true,
          contentFlags: true,
          canonicalUrlAr: true,
          canonicalUrlEn: true,
          seoJson: true,
          ogJson: true
        }
      }),
    (row) => visitPage(row.id, row)
  );
  await batches(
    (args) => tx.pageWidget.findMany({ ...args, select: { id: true, pageId: true, ...content } }),
    (row) => visitPage(row.pageId, row.contentAr, row.contentEn, row.config)
  );
  await batches(
    (args) =>
      tx.templateSection.findMany({
        ...args,
        select: { id: true, template: { select: names }, ...content }
      }),
    (row) =>
      visit(
        named("template", row.template),
        "templates.read",
        row.contentAr,
        row.contentEn,
        row.config
      )
  );
  await batches(
    (args) =>
      tx.blockDefinition.findMany({
        ...args,
        select: { ...names, defaultContentAr: true, defaultContentEn: true, defaultConfig: true }
      }),
    (row) =>
      visit(
        named("block", row),
        "blocks.read",
        row.defaultContentAr,
        row.defaultContentEn,
        row.defaultConfig
      )
  );
  await batches(
    (args) =>
      tx.featureCardPresentation.findMany({
        ...args,
        select: {
          id: true,
          feature: { select: { pageId: true } },
          contentAr: true,
          contentEn: true
        }
      }),
    (row) => visitPage(row.feature.pageId, row.contentAr, row.contentEn)
  );
  await batches(
    (args) =>
      tx.navigationItem.findMany({
        ...args,
        select: { id: true, labelAr: true, labelEn: true, pageId: true, url: true, metadata: true }
      }),
    (row) =>
      visit(
        { id: row.id, kind: "navigation", titleAr: row.labelAr, titleEn: row.labelEn },
        "navigation.read",
        row.pageId,
        row.url,
        row.metadata
      )
  );
  await batches(
    (args) =>
      tx.footerSection.findMany({
        ...args,
        select: { id: true, titleAr: true, titleEn: true, contentAr: true, contentEn: true }
      }),
    (row) =>
      visit(
        {
          id: row.id,
          kind: "footer",
          titleAr: row.titleAr || "التذييل",
          titleEn: row.titleEn || "Footer"
        },
        "navigation.read",
        row.contentAr,
        row.contentEn
      )
  );
  await batches(
    (args) =>
      tx.popupCampaign.findMany({
        ...args,
        select: { ...names, ...content, targetPages: { select: { pageId: true } } }
      }),
    (row) =>
      visit(
        named("popup", row),
        "pages.read",
        row.targetPages,
        row.config,
        row.contentAr,
        row.contentEn
      )
  );
  for (const type of await tx.popupTypeDefaults.findMany({
    orderBy: { kind: "asc" },
    select: { kind: true, defaults: true }
  })) {
    visit(
      {
        kind: "popup",
        id: type.kind,
        titleAr: "إعدادات النوع " + type.kind,
        titleEn: "Popup defaults " + type.kind
      },
      "pages.read",
      type.defaults
    );
  }
  await batches(
    (args) =>
      tx.fAQItem.findMany({
        ...args,
        select: {
          id: true,
          questionAr: true,
          questionEn: true,
          answerAr: true,
          answerEn: true,
          relatedPageId: true
        }
      }),
    (row) =>
      visit(
        { kind: "faq", id: row.id, titleAr: row.questionAr, titleEn: row.questionEn },
        "pages.read",
        row.relatedPageId,
        row.answerAr,
        row.answerEn
      )
  );
  await batches(
    (args) =>
      tx.externalLink.findMany({
        ...args,
        select: { id: true, key: true, labelAr: true, labelEn: true, url: true, metadata: true }
      }),
    (row) =>
      visit(
        {
          kind: "other",
          id: row.id,
          titleAr: row.labelAr || row.key,
          titleEn: row.labelEn || row.key
        },
        "external_links.read",
        row.url,
        row.metadata
      )
  );
  await batches(
    (args) =>
      tx.blogPost.findMany({
        ...args,
        select: {
          id: true,
          pageId: true,
          titleAr: true,
          titleEn: true,
          contentAr: true,
          contentEn: true,
          canonicalUrlAr: true,
          canonicalUrlEn: true,
          excerptAr: true,
          excerptEn: true,
          seoJson: true,
          ogJson: true
        }
      }),
    (row) => {
      const body = [
        row.contentAr,
        row.contentEn,
        row.canonicalUrlAr,
        row.canonicalUrlEn,
        row.excerptAr,
        row.excerptEn,
        row.seoJson,
        row.ogJson
      ];
      if (row.pageId) visitPage(row.pageId, ...body);
      else
        visit(
          { kind: "blog", id: row.id, titleAr: row.titleAr, titleEn: row.titleEn },
          "blog.read",
          ...body
        );
    }
  );

  await batches(
    (args) =>
      tx.feature.findMany({
        ...args,
        select: { id: true, pageId: true, summaryAr: true, summaryEn: true }
      }),
    (row) => visitPage(row.pageId, row.summaryAr, row.summaryEn)
  );
  await batches(
    (args) =>
      tx.featureCategory.findMany({
        ...args,
        select: { ...names, descriptionAr: true, descriptionEn: true }
      }),
    (row) => {
      if (row.id !== subject.taxonomy?.id)
        visit(named("other", row), "features.read", row.descriptionAr, row.descriptionEn);
    }
  );
  await batches(
    (args) =>
      tx.onboardingVideo.findMany({
        ...args,
        select: {
          id: true,
          titleAr: true,
          titleEn: true,
          descriptionAr: true,
          descriptionEn: true,
          videoSourceUrl: true,
          seoJson: true,
          ogJson: true
        }
      }),
    (row) =>
      visit(
        { kind: "other", id: row.id, titleAr: row.titleAr, titleEn: row.titleEn },
        "pages.read",
        row.descriptionAr,
        row.descriptionEn,
        row.videoSourceUrl,
        row.seoJson,
        row.ogJson
      )
  );
  await batches(
    (args) =>
      tx.pricingPlan.findMany({
        ...args,
        select: {
          ...names,
          descriptionAr: true,
          descriptionEn: true,
          quoteDescriptionAr: true,
          quoteDescriptionEn: true,
          featuresJson: true
        }
      }),
    (row) =>
      visit(
        named("other", row),
        "pricing.read",
        row.descriptionAr,
        row.descriptionEn,
        row.quoteDescriptionAr,
        row.quoteDescriptionEn,
        row.featuresJson
      )
  );
}
