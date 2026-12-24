import { ApiProperty } from "@nestjs/swagger";
import { ArrayMaxSize, IsArray, IsInt, Max, Min, ValidateBy } from "class-validator";
import { z } from "zod";

export const historySectionLimit = 200;
const statuses = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;
const fields = z.record(z.string(), z.unknown());
export const snapshot = z.strictObject({
  blockDefinitionId: z.uuid(),
  contentAr: fields,
  contentEn: fields,
  config: fields.nullable(),
  status: z.enum(statuses),
  isRequired: z.boolean().optional()
});
const entry = z.union([z.strictObject({ id: z.uuid() }), snapshot]);
const removal = z.strictObject({ id: z.uuid(), expectedSectionVersion: z.int32().positive() });

export type SectionSnapshot = z.infer<typeof snapshot>;

function validEntries(name: string, schema: z.ZodType) {
  return ValidateBy(
    { name, validator: { validate: (value: unknown) => schema.safeParse(value).success } },
    { each: true }
  );
}

const uuid = { type: "string", format: "uuid" };
const object = { type: "object", additionalProperties: true };
const version = { type: "integer", minimum: 1, maximum: 2_147_483_647 } as const;

export class SectionHistoryDto {
  @ApiProperty(version)
  @IsInt()
  @Min(1)
  @Max(version.maximum)
  expectedOwnerVersion!: number;

  @ApiProperty({
    type: "array",
    maxItems: historySectionLimit,
    items: {
      oneOf: [
        { type: "object", additionalProperties: false, required: ["id"], properties: { id: uuid } },
        {
          type: "object",
          additionalProperties: false,
          required: ["blockDefinitionId", "contentAr", "contentEn", "config", "status"],
          properties: {
            blockDefinitionId: uuid,
            contentAr: object,
            contentEn: object,
            config: { ...object, nullable: true },
            status: { type: "string", enum: [...statuses] },
            isRequired: { type: "boolean", description: "Template sections only" }
          }
        }
      ]
    }
  })
  @IsArray()
  @ArrayMaxSize(historySectionLimit)
  @validEntries("historySection", entry)
  sections!: z.infer<typeof entry>[];

  @ApiProperty({
    type: "array",
    maxItems: historySectionLimit,
    items: {
      type: "object",
      additionalProperties: false,
      required: ["id", "expectedSectionVersion"],
      properties: { id: uuid, expectedSectionVersion: version }
    }
  })
  @IsArray()
  @ArrayMaxSize(historySectionLimit)
  @validEntries("historyRemoval", removal)
  removed!: z.infer<typeof removal>[];
}
