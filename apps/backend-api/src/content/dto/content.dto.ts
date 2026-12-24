import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  ValidateIf,
  IsUUID,
  Matches,
  MaxLength,
  Max,
  Min,
  MinLength
} from "class-validator";
import { Transform } from "class-transformer";
import { IsPastPublicationDate } from "../blog-publication-date.js";
import {
  publicFeatureIconKeySchema,
  type PublicFeatureIconKey
} from "@taskedin/shared-types-validation";

const pageStatuses = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

const trimTaxonomyText = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class BlogCategoryDto {
  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  nameAr!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  nameEn!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  slugAr!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  slugEn!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  ordering?: number;
}

export { FeatureCategoryDto, UpdateFeatureCategoryDto } from "./feature-category.dto.js";

export class FeatureCardDetailsDto {
  @IsOptional()
  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nameAr?: string | null;

  @IsOptional()
  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nameEn?: string | null;

  @IsOptional() @IsUUID() imageMediaId?: string | null;

  @IsOptional() @IsUUID() iconMediaId?: string | null;

  @IsString()
  @MaxLength(500)
  summaryAr!: string;

  @IsString()
  @MaxLength(500)
  summaryEn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelEn?: string;

  @IsIn(publicFeatureIconKeySchema.options)
  iconKey!: PublicFeatureIconKey;

  @IsBoolean()
  showOnIndex!: boolean;
}

export class FeatureDto extends FeatureCardDetailsDto {
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  categoryId!: string | null;
}

export class BlogTagDto extends BlogCategoryDto {}

export class BlogPostDto {
  @IsString()
  titleAr!: string;

  @IsString()
  titleEn!: string;

  @IsString()
  slugAr!: string;

  @IsString()
  slugEn!: string;

  @IsOptional()
  @IsString()
  pageId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagIds?: string[];

  @IsOptional()
  @IsString()
  excerptAr?: string;

  @IsOptional()
  @IsString()
  excerptEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelEn?: string;

  @IsOptional()
  @IsString()
  contentAr?: string;

  @IsOptional()
  @IsString()
  contentEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  authorNameAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  authorNameEn?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  readingTimeMinutesAr?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  readingTimeMinutesEn?: number;

  @IsOptional()
  @IsString()
  coverMediaId?: string;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  featuredOrder?: number;

  @IsOptional()
  @IsIn(pageStatuses)
  status?: (typeof pageStatuses)[number];

  @IsPastPublicationDate()
  publishedAt?: string;

  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  canonicalUrlAr?: string;

  @IsOptional()
  @IsString()
  canonicalUrlEn?: string;

  @IsOptional()
  @IsBoolean()
  indexable?: boolean;
}

export class FAQItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  questionAr!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  questionEn!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(30_000)
  answerAr!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(30_000)
  answerEn!: string;

  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @IsOptional()
  @IsString()
  categoryKey?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  relatedLabelAr?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  relatedLabelEn?: string | null;

  @IsOptional()
  @IsString()
  relatedPageId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9][a-z0-9_-]*$/)
  relatedExternalLinkKey?: string | null;

  @IsOptional()
  @IsBoolean()
  showOnHome?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordering?: number;

  @IsOptional()
  @IsIn(pageStatuses)
  status?: (typeof pageStatuses)[number];
}

export class FAQCategoryDto {
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9][a-z0-9_-]*$/)
  key!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameAr!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameEn!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9_999)
  ordering?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class OnboardingVideoDto {
  @IsString()
  titleAr!: string;

  @IsString()
  titleEn!: string;

  @IsOptional()
  @IsString()
  descriptionAr?: string;

  @IsOptional()
  @IsString()
  descriptionEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ctaLabelEn?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsUrl({ protocols: ["https"], require_protocol: true, require_valid_protocol: true })
  videoSourceUrl?: string;

  @IsOptional()
  @IsString()
  uploadedMediaId?: string;

  @IsOptional()
  @IsString()
  thumbnailMediaId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86_400)
  durationSeconds?: number;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordering?: number;

  @IsOptional()
  @IsIn(pageStatuses)
  status?: (typeof pageStatuses)[number];
}

export class OnboardingCategoryDto {
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9][a-z0-9_-]*$/)
  key!: string;

  @IsString()
  @MaxLength(160)
  nameAr!: string;

  @IsString()
  @MaxLength(160)
  nameEn!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9_999)
  ordering?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
