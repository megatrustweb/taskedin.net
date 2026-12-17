import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

export interface SectionOrdering {
  id: string;
  ordering: number;
}

type SectionOrderingClient = Pick<Prisma.TransactionClient, "templateSection">;

export function requireDensePermutation(
  current: readonly SectionOrdering[],
  requested: readonly SectionOrdering[]
): void {
  const currentIds = [...new Set(current.map((section) => section.id))].sort();
  const requestedIds = [...new Set(requested.map((section) => section.id))].sort();
  const requestedOrder = [...new Set(requested.map((section) => section.ordering))].sort(
    (left, right) => left - right
  );
  const denseOrder = Array.from({ length: current.length }, (_, index) => index);
  if (
    current.length !== requested.length ||
    requestedIds.length !== requested.length ||
    JSON.stringify(currentIds) !== JSON.stringify(requestedIds) ||
    JSON.stringify(requestedOrder) !== JSON.stringify(denseOrder)
  ) {
    throw new BadRequestException("Section ordering must be a complete dense permutation.");
  }
}

export async function applyDenseOrdering(
  transaction: SectionOrderingClient,
  templateId: string,
  sections: readonly SectionOrdering[]
): Promise<void> {
  if (sections.length === 0) return;
  await transaction.templateSection.updateMany({
    where: { templateId },
    data: { ordering: { increment: sections.length + 1 } }
  });
  for (const section of [...sections].sort((left, right) => left.ordering - right.ordering)) {
    await transaction.templateSection.update({
      where: { id: section.id },
      data: { ordering: section.ordering }
    });
  }
}
