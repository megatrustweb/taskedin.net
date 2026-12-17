import { applyDecorators } from "@nestjs/common";
import { pricingTypes, type PricingType } from "@taskedin/shared-types-validation";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
  ValidateIf
} from "class-validator";

const supplied = () => ValidateIf((_record: unknown, value: unknown) => value !== undefined);
const keyPattern = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const idPattern = /^[A-Za-z0-9_-]{1,128}$/;

function text() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === "string" ? value.trim() : value
    ),
    IsString(),
    MaxLength(1000),
    Matches(/^[^<>]*$/)
  );
}

function amount() {
  return applyDecorators(IsOptional(), IsString(), Matches(/^\d{1,12}(?:\.\d{1,6})?$/));
}

export class PricingVersionDto {
  @IsDateString({ strict: true })
  updatedAt!: string;
}

class PricingRecordDto {
  @supplied()
  @IsDateString({ strict: true })
  updatedAt?: string;

  @supplied()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  ordering?: number;
}

class NamedRecordDto extends PricingRecordDto {
  @text()
  @MinLength(1)
  nameAr!: string;

  @text()
  @MinLength(1)
  nameEn!: string;
}

export class PricingPlanDto extends NamedRecordDto {
  @supplied()
  @Matches(keyPattern)
  key?: string;

  @supplied()
  @IsIn(pricingTypes)
  pricingType?: PricingType;

  @IsOptional()
  @text()
  descriptionAr?: string | null;

  @IsOptional()
  @text()
  descriptionEn?: string | null;

  @amount()
  monthlyPrice?: string | null;

  @amount()
  yearlyPrice?: string | null;

  @amount()
  monthlyPriceBeforeDiscount?: string | null;

  @amount()
  yearlyPriceBeforeDiscount?: string | null;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  @NotEquals("TBD")
  currency?: string | null;

  @supplied()
  @IsBoolean()
  isMostPopular?: boolean;

  @IsOptional()
  @text()
  ctaLabelAr?: string | null;

  @IsOptional()
  @text()
  ctaLabelEn?: string | null;

  @IsOptional()
  @Matches(keyPattern)
  ctaExternalLinkKey?: string | null;

  @IsOptional()
  @text()
  quoteTitleAr?: string | null;

  @IsOptional()
  @text()
  quoteTitleEn?: string | null;

  @IsOptional()
  @text()
  quoteDescriptionAr?: string | null;

  @IsOptional()
  @text()
  quoteDescriptionEn?: string | null;

  @IsOptional()
  @text()
  quoteButtonAr?: string | null;

  @IsOptional()
  @text()
  quoteButtonEn?: string | null;

  @supplied()
  @IsBoolean()
  showTrialButton?: boolean;

  @IsOptional()
  @Matches(idPattern)
  quoteRequestTypeId?: string | null;

  @supplied()
  @IsObject()
  featuresJson?: unknown;

  @supplied()
  @IsIn(["DRAFT", "PUBLISHED", "ARCHIVED"])
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";

  @supplied()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @Matches(idPattern, { each: true })
  moduleIds?: string[];
}

export class PricingModuleDto extends NamedRecordDto {
  @IsOptional()
  @Matches(idPattern)
  iconMediaId?: string | null;

  @IsOptional()
  @text()
  tooltipAr?: string | null;

  @IsOptional()
  @text()
  tooltipEn?: string | null;
}

export class PricingComparisonRowDto extends PricingRecordDto {
  @text()
  @MinLength(1)
  labelAr!: string;

  @text()
  @MinLength(1)
  labelEn!: string;

  @supplied()
  @Matches(keyPattern)
  group?: string;

  @supplied()
  @text()
  @MinLength(1)
  groupLabelAr?: string;

  @supplied()
  @text()
  @MinLength(1)
  groupLabelEn?: string;

  @supplied()
  @IsInt()
  @Min(0)
  @Max(10_000)
  groupOrdering?: number;

  @IsOptional()
  @text()
  tooltipAr?: string | null;

  @IsOptional()
  @text()
  tooltipEn?: string | null;

  @IsObject()
  values!: unknown;
}
