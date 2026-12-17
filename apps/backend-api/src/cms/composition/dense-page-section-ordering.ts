import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

export interface PageSectionOrdering {
  id: string;
  ordering: number;
}

export function requireDensePagePermutation(
  current: readonly PageSectionOrdering[],
  requested: readonly PageSectionOrdering[]
): void {
  const ids = (values: readonly PageSectionOrdering[]) =>
    [...new Set(values.map((value) => value.id))].sort();
  const order = [...new Set(requested.map((value) => value.ordering))].sort(
    (left, right) => left - right
  );
  const dense = Array.from({ length: current.length }, (_, index) => index);
  if (
    current.length !== requested.length ||
    ids(requested).length !== requested.length ||
    JSON.stringify(ids(current)) !== JSON.stringify(ids(requested)) ||
    JSON.stringify(order) !== JSON.stringify(dense)
  ) {
    throw new BadRequestException("Page section ordering must be a complete dense permutation.");
  }
}

export async function applyDensePageOrdering(
  transaction: Pick<Prisma.TransactionClient, "pageWidget">,
  pageId: string,
  sections: readonly PageSectionOrdering[]
): Promise<void> {
  if (sections.length === 0) return;
  await transaction.pageWidget.updateMany({
    where: { pageId },
    data: { ordering: { increment: sections.length + 1 } }
  });
  for (const section of [...sections].sort((left, right) => left.ordering - right.ordering)) {
    await transaction.pageWidget.update({
      where: { id: section.id },
      data: { ordering: section.ordering }
    });
  }
}
