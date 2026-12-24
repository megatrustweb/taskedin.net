import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf
} from "class-validator";
import { Transform, Type } from "class-transformer";
import { isoCountryCodes } from "@taskedin/shared-types-validation";

export class PublicPageByPathQueryDto {
  @IsString()
  @MaxLength(2_048)
  path = "/";
}

export class PublicLanguageQueryDto {
  @IsOptional()
  @IsIn(["ar", "en"])
  language?: "ar" | "en";
}

export class PublicRedirectQueryDto extends PublicPageByPathQueryDto {
  @IsOptional()
  @IsIn(["ar", "en"])
  language?: "ar" | "en";
}

export class PublicBlogQueryDto {
  @IsOptional()
  @IsIn(["ar", "en"])
  language: "ar" | "en" = "en";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  tag?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  pageSize = 6;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  featuredLimit = 3;

  @IsOptional()
  @Type(() => Number)
  @IsIn([3])
  relatedLimit?: 3;

  @ValidateIf(
    (query: PublicBlogQueryDto) => query.relatedLimit !== undefined || query.pageId !== undefined
  )
  @IsUUID()
  pageId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string"
      ? value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : value
  )
  @IsArray()
  @ArrayMaxSize(3)
  @IsUUID("4", { each: true })
  ids?: string[];
}

export class PublicServiceRequestDto {
  // The discriminated quote payload is strictly validated by publicPricingQuoteSchema.
  @Allow()
  pricingPlanId?: string;

  @Allow()
  teamSize?: number;

  @Allow()
  pricingModuleIds?: string[];

  @Allow()
  idempotencyKey?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @IsEmail()
  @MaxLength(220)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  phone?: string;

  @IsString()
  @IsIn(isoCountryCodes)
  country!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ValidateIf((payload: PublicServiceRequestDto) => payload.pricingPlanId === undefined)
  @IsUUID()
  requestTypeId?: string;

  @ValidateIf((payload: PublicServiceRequestDto) => payload.pricingPlanId === undefined)
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  message?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsUUID("4", { each: true })
  attachmentMediaIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  captchaToken?: string;
}
