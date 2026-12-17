import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import type { PrismaService } from "../database/prisma.service.js";

export function structureConflict(): never {
  throw new ConflictException({
    code: "SITE_STRUCTURE_CONFLICT",
    message: "This content changed. Reload before saving."
  });
}

export function requireStructureVersion<T extends { version: number }>(
  row: T | null,
  version: number
): T {
  if (!row) throw new NotFoundException("Site structure item not found.");
  if (row.version !== version) structureConflict();
  return row;
}

export function assertCompleteOrder(
  rows: { id: string; version: number }[],
  items: { id: string; ordering: number; expectedVersion: number }[]
) {
  if (
    !items.length ||
    new Set(items.map((item) => item.id)).size !== items.length ||
    new Set(items.map((item) => item.ordering)).size !== items.length ||
    items.some((item) => item.ordering < 0 || item.ordering >= items.length)
  ) {
    throw new BadRequestException("Provide each item once in a complete, dense order.");
  }
  if (rows.length !== items.length || rows.some((row) => !items.some((item) => item.id === row.id)))
    structureConflict();
  for (const row of rows)
    requireStructureVersion(row, items.find((item) => item.id === row.id)!.expectedVersion);
}

export async function structureTransaction<T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  try {
    return await prisma.$transaction(work, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2034")
      structureConflict();
    throw error;
  }
}
