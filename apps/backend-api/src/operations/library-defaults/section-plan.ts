import { isDeepStrictEqual } from "node:util";
import type { TemplateSection } from "@taskedin/database/client";
import type { Prisma } from "@taskedin/database/client";
export type BlockSeedSource = {
  contentAr: Prisma.InputJsonValue;
  contentEn: Prisma.InputJsonValue;
  config: Prisma.InputJsonValue | null;
};

export type DesiredSection = BlockSeedSource & {
  blockDefinitionId: string;
  status: TemplateSection["status"];
  sourceTemplateSectionId: string | null;
};

export function sameSource(
  left: Pick<TemplateSection, "contentAr" | "contentEn" | "config">,
  right: BlockSeedSource
) {
  return (
    isDeepStrictEqual(left.contentAr, right.contentAr) &&
    isDeepStrictEqual(left.contentEn, right.contentEn) &&
    isDeepStrictEqual(left.config, right.config)
  );
}

// Reserve exact lineage before matching duplicate blocks. Never drop a template-only
// section implicitly: it can still own required flags and PageWidget references.
export function planSections(existing: TemplateSection[], desired: DesiredSection[]) {
  const unused = new Set(existing);
  const matches = desired.map((w) => {
    const previous = existing.find(
      (s) => s.id === w.sourceTemplateSectionId && s.blockDefinitionId === w.blockDefinitionId
    );
    if (previous && unused.delete(previous)) return previous;
    return undefined;
  });
  const rows = desired.map((section, ordering) => {
    const sameBlock = existing.filter(
      (s) => unused.has(s) && s.blockDefinitionId === section.blockDefinitionId
    );
    const previous =
      matches[ordering] ?? sameBlock.find((s) => sameSource(s, section)) ?? sameBlock[0];
    if (previous) unused.delete(previous);
    const changed =
      !previous ||
      previous.ordering !== ordering ||
      previous.status !== section.status ||
      !sameSource(previous, section);
    return { section, ordering, previous, changed };
  });
  if (unused.size) throw new Error("Unmatched template sections require manual review.");
  return rows;
}
