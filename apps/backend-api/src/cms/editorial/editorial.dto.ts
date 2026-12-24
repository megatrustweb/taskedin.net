import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsUUID,
  IsInt,
  IsObject,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested
} from "class-validator";
import { z } from "zod";
import { FeatureDto } from "../../content/dto/content.dto.js";
import { BlogListingDto, PageMetadataDto } from "../pages/dto/pages.dto.js";
import { CreateTemplateDto } from "../templates/dto/templates.dto.js";
import { historySectionLimit, snapshot } from "../composition/dto/section-history.dto.js";

export const editorialRow = z.strictObject({
  id: z.uuid(),
  version: z.int32().nonnegative(),
  value: snapshot.optional(),
  source: z
    .strictObject({ id: z.uuid(), revision: z.int32().positive(), sectionId: z.uuid() })
    .optional()
});
export type WorkingRow = z.infer<typeof editorialRow>;
const provided = () => ValidateIf((_object, value: unknown) => value !== undefined);

export class DiscardDraftDto {
  @IsUUID() draftId!: string;
  @IsInt() @Min(1) draftVersion!: number;
}
export class EditorialSaveDto {
  @provided() @IsUUID() draftId?: string;
  @IsInt() @Min(1) ownerVersion!: number;
  @IsInt() @Min(0) draftVersion!: number;
  @IsIn(["draft", "publish"]) intent!: "draft" | "publish";
  @provided() @IsObject() @Type(() => PageMetadataDto) @ValidateNested() metadata?: PageMetadataDto;
  @provided()
  @IsObject()
  @Type(() => CreateTemplateDto)
  @ValidateNested()
  template?: CreateTemplateDto;
  @provided() @IsObject() @Type(() => FeatureDto) @ValidateNested() feature?: FeatureDto;
  @provided() @IsObject() @Type(() => BlogListingDto) @ValidateNested() blog?: BlogListingDto;
  @provided()
  @IsArray()
  @ArrayMaxSize(historySectionLimit)
  @ValidateBy(
    {
      name: "editorialRow",
      validator: { validate: (value: unknown) => editorialRow.safeParse(value).success }
    },
    { each: true }
  )
  sections?: WorkingRow[];
  @provided()
  @ValidateBy({
    name: "templateReplacement",
    validator: { validate: (value: unknown) => z.uuid().safeParse(value).success }
  })
  replaceWith?: string;
}
