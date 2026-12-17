import { Transform } from "class-transformer";
import {
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf
} from "class-validator";
import {
  featureCategoryIconKeys,
  type PublicFeatureCategory
} from "@taskedin/shared-types-validation";

const trimTaxonomyText = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class FeatureCategoryDto {
  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nameAr!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nameEn!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MaxLength(200)
  @Matches(/^[\p{L}\p{M}\p{N}_-]+$/u)
  slugAr!: string;

  @Transform(trimTaxonomyText)
  @IsString()
  @MaxLength(200)
  @Matches(/^[\p{L}\p{M}\p{N}_-]+$/u)
  slugEn!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  ordering?: number;

  @Transform(trimTaxonomyText)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionAr?: string | null;

  @Transform(trimTaxonomyText)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionEn?: string | null;

  @IsOptional() @IsUUID() imageMediaId?: string | null;

  @IsOptional() @IsUUID() iconMediaId?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(featureCategoryIconKeys)
  iconKey?: PublicFeatureCategory["iconKey"];
}

export class UpdateFeatureCategoryDto extends FeatureCategoryDto {
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
