import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateBy,
  ValidateNested
} from "class-validator";
import { editorialRow, type WorkingRow } from "../editorial/editorial.dto.js";
import { UpdateBlogPageTaxonomyDto, UpdatePageDto } from "../pages/dto/pages.dto.js";

export class PreviewContentDto {
  @IsObject() contentAr!: Record<string, unknown>;
  @IsObject() contentEn!: Record<string, unknown>;
  @IsObject() config!: Record<string, unknown>;
}

export class PreviewDraftDto {
  @IsUUID() id!: string;
  @IsInt() @Min(1) version!: number;
  @IsBoolean() visible!: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PreviewContentDto)
  content?: PreviewContentDto;
}

export class CreatePrivatePreviewDto extends UpdatePageDto {
  @IsIn(["ar", "en"]) language!: "ar" | "en";

  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique((value?: PreviewDraftDto) => value?.id)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PreviewDraftDto)
  drafts!: PreviewDraftDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique((item?: WorkingRow) => item?.id)
  @ValidateBy(
    {
      name: "previewRow",
      validator: { validate: (item: unknown) => editorialRow.safeParse(item).success }
    },
    { each: true }
  )
  rows?: WorkingRow[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateBlogPageTaxonomyDto)
  blog?: UpdateBlogPageTaxonomyDto;
}

export class ReadPrivatePreviewDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{43}$/u)
  token!: string;
}
