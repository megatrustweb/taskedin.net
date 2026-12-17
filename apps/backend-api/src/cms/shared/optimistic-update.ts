import { ConflictException } from "@nestjs/common";

interface OptimisticUpdateInput<Data extends object, Result> {
  id: string;
  expectedVersion: number;
  data: Data;
  updateMany: (args: {
    where: { id: string; version: number };
    data: Data & { version: { increment: 1 } };
  }) => Promise<{ count: number }>;
  reload: (id: string) => Promise<Result>;
}

export async function optimisticUpdate<Data extends object, Result>(
  input: OptimisticUpdateInput<Data, Result>
): Promise<Result> {
  const result = await input.updateMany({
    where: { id: input.id, version: input.expectedVersion },
    data: { ...input.data, version: { increment: 1 } }
  });

  if (result.count !== 1) {
    throw compositionConflict(input.id, input.expectedVersion);
  }

  return input.reload(input.id);
}

export function compositionConflict(id: string, expectedVersion: number): ConflictException {
  return new ConflictException({
    code: "COMPOSITION_CONFLICT",
    message: "This composition changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}
