import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested
} from "class-validator";
import { ApiProperty, ApiPropertyOptional, IntersectionType } from "@nestjs/swagger";
import { IsPastPublicationDate } from "../../../content/blog-publication-date.js";
import { FeatureCardDetailsDto } from "../../../content/dto/content.dto.js";
import { AddSectionDto } from "../../shared/add-section.dto.js";

export const pagesPageSizeOptions = [10, 20, 50, 100, 200] as const;
const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class PageIdParamDto {
  @IsUUID()
  id!: string;
}

export class PageSlugAvailabilityQueryDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  slug!: string;

  @IsIn(["ar", "en"])
  language!: "ar" | "en";

  @IsOptional()
  @IsUUID()
  excludeId?: string;
}

export class PageSectionParamsDto extends PageIdParamDto {
  @IsUUID()
  sectionId!: string;
}

export class ListPagesQueryDto {
  @IsOptional()
  @IsIn(["general", "features", "blogs"])
  scope?: "general" | "features" | "blogs";

  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED", "ARCHIVED"])
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";

  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  tagId?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(pagesPageSizeOptions)
  pageSize: (typeof pagesPageSizeOptions)[number] = 20;
}

export class SeoMetadataDto {
  @IsOptional() @IsUUID() imageMediaId?: string;
  @IsOptional() @IsString() @MaxLength(70) metaTitleAr?: string;
  @IsOptional() @IsString() @MaxLength(70) metaTitleEn?: string;
  @IsOptional() @IsString() @MaxLength(320) metaDescriptionAr?: string;
  @IsOptional() @IsString() @MaxLength(320) metaDescriptionEn?: string;
  @IsOptional() @IsString() @MaxLength(120) focusKeyphraseAr?: string;
  @IsOptional() @IsString() @MaxLength(120) focusKeyphraseEn?: string;
}

export class OpenGraphMetadataDto {
  @IsOptional() @IsString() @MaxLength(95) titleAr?: string;
  @IsOptional() @IsString() @MaxLength(95) titleEn?: string;
  @IsOptional() @IsString() @MaxLength(300) descriptionAr?: string;
  @IsOptional() @IsString() @MaxLength(300) descriptionEn?: string;
  @IsOptional() @IsUUID() imageMediaId?: string;
}

export class PageMetadataDto {
  @ApiProperty({ type: String, minLength: 1 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  titleAr!: string;
  @ApiProperty({ type: String, minLength: 1 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  titleEn!: string;
  @ApiProperty({ type: String, minLength: 1, maxLength: 200 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  slugAr!: string;
  @ApiProperty({ type: String, minLength: 1, maxLength: 200 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  slugEn!: string;

  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @ValidateNested() @Type(() => SeoMetadataDto) seo?: SeoMetadataDto;
  @IsOptional()
  @ValidateNested()
  @Type(() => OpenGraphMetadataDto)
  openGraph?: OpenGraphMetadataDto;
  @IsOptional() @IsString() @MaxLength(2048) canonicalUrlAr?: string;
  @IsOptional() @IsString() @MaxLength(2048) canonicalUrlEn?: string;
  @IsOptional() @IsBoolean() indexable?: boolean;
}

export class CreatePageDto extends PageMetadataDto {
  @IsUUID()
  templateId!: string;
}

export class CreateFeaturePageDto extends PageMetadataDto {
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsUUID()
  categoryId!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => FeatureCardDetailsDto)
  details?: FeatureCardDetailsDto;
}

export class BlogPageTaxonomyDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  tagIds?: string[];
}

export class BlogListingDto extends BlogPageTaxonomyDto {
  @ApiPropertyOptional({
    type: String,
    format: "date-time",
    description:
      "Past publication instant with a UTC offset. Does not publish or schedule the post."
  })
  @IsPastPublicationDate()
  publishedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  excerptAr?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  excerptEn?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelAr?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelEn?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(160)
  authorNameAr?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(160)
  authorNameEn?: string | null;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  readingTimeMinutesAr?: number | null;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  readingTimeMinutesEn?: number | null;
  @IsOptional()
  @IsUUID()
  coverMediaId?: string | null;
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  featuredOrder?: number;
}

export class CreateBlogPageDto extends IntersectionType(PageMetadataDto, BlogListingDto) {}

export class UpdateBlogPageTaxonomyDto extends BlogListingDto {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class UpdatePageDto extends PageMetadataDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class BulkPageStatusDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 200 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  ids!: string[];

  @IsIn(["DRAFT", "PUBLISHED"])
  status!: "DRAFT" | "PUBLISHED";
}

export class ApplyPageTemplateDto {
  @IsUUID()
  templateId!: string;

  @IsIn(["REPLACE", "APPEND"])
  mode: "REPLACE" | "APPEND" = "REPLACE";

  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;
}

export class AddPageSectionDto extends AddSectionDto {}

export class UpdatePageSectionDto {
  @ApiProperty({ type: "object", additionalProperties: true })
  @IsObject()
  contentAr!: Record<string, unknown>;

  @ApiProperty({ type: "object", additionalProperties: true })
  @IsObject()
  contentEn!: Record<string, unknown>;

  @ApiPropertyOptional({ type: "object", nullable: true, additionalProperties: true })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown> | null;

  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;

  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class PageSectionVersionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedSectionVersion!: number;
}

export class SetPageSectionVisibilityDto extends PageSectionVersionDto {
  @IsBoolean()
  visible!: boolean;
}

export class PageSectionOrderDto {
  @IsUUID()
  id!: string;

  @IsInt()
  @Min(0)
  ordering!: number;
}

export class ReorderPageSectionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PageSectionOrderDto)
  sections!: PageSectionOrderDto[];

  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;
}
