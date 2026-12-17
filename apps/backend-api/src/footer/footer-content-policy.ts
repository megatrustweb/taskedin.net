import { BadRequestException } from "@nestjs/common";
import { isDeepStrictEqual } from "node:util";
import { footerAuthoringContentSchema } from "@taskedin/shared-types-validation";

export function assertFooterContent(input: unknown, previous?: unknown) {
  // An unrelated title/visibility edit must never rewrite retained legacy data.
  if (previous !== undefined && isDeepStrictEqual(input, previous)) return;
  const parsed = footerAuthoringContentSchema.safeParse(input);
  if (!parsed.success)
    throw new BadRequestException({
      code: "INVALID_FOOTER_CONTENT",
      message: "Review the footer fields and destinations."
    });
  const inspect = (value: unknown) => {
    if (Array.isArray(value)) {
      const ids = value.flatMap((row) =>
        row && typeof row === "object" && "id" in row ? [row.id] : []
      );
      if (new Set(ids).size !== ids.length)
        throw new BadRequestException("Footer item identifiers must be unique.");
      value.forEach(inspect);
    } else if (value && typeof value === "object") Object.values(value).forEach(inspect);
  };
  inspect(input);
}
