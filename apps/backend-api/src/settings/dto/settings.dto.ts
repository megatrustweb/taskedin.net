import {
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  ValidateIf
} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { analyticsEventGroup, type AnalyticsEventGroup } from "@taskedin/shared-types-validation";

export class VersionedSettingsDto {
  @ValidateIf((_dto, value) => value !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}

export class UpdateSiteSettingsDto extends VersionedSettingsDto {
  @IsOptional()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/)
  @ApiPropertyOptional({ type: String, nullable: true })
  landingPageId?: string | null;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(analyticsEventGroup.options.length)
  @IsIn(analyticsEventGroup.options, { each: true })
  @ApiPropertyOptional({ type: [String], enum: analyticsEventGroup.options })
  analyticsEvents?: AnalyticsEventGroup[];

  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(["ar", "en"])
  defaultLanguage?: "ar" | "en";

  @IsOptional()
  @IsString()
  siteUrl?: string;

  @IsOptional()
  @IsString()
  adminUrl?: string;

  @IsOptional()
  @IsString()
  apiUrl?: string;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  maintenanceMode?: boolean;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsObject()
  @ApiPropertyOptional({
    type: "object",
    description: "Version 1 bilingual visitor notice and optional UTC countdown.",
    additionalProperties: false,
    properties: {
      version: { type: "integer", enum: [1] },
      titleAr: { type: "string", maxLength: 160 },
      titleEn: { type: "string", maxLength: 160 },
      descriptionAr: { type: "string", maxLength: 800 },
      descriptionEn: { type: "string", maxLength: 800 },
      eyebrowAr: { type: "string", maxLength: 64 },
      eyebrowEn: { type: "string", maxLength: 64 },
      retryLabelAr: { type: "string", maxLength: 64 },
      retryLabelEn: { type: "string", maxLength: 64 },
      showRetry: { type: "boolean" },
      showCountdown: { type: "boolean" },
      returnAt: { type: "string", format: "date-time", nullable: true }
    }
  })
  maintenanceBlock?: Record<string, unknown>;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  publicPageLoaderEnabled?: boolean;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  sitemapEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  robotsTxt?: string | null;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsObject()
  @ApiPropertyOptional({ type: "object", additionalProperties: false })
  seo?: Record<string, unknown>;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(["auto", "off", "ga4", "gtm", "both"])
  analyticsMode?: "auto" | "off" | "ga4" | "gtm" | "both";

  @IsOptional()
  @IsString()
  ga4MeasurementId?: string | null;

  @IsOptional()
  @IsString()
  gtmContainerId?: string | null;
}

export class UpdateBrandingSettingsDto {
  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  useLocalizedDescriptions?: boolean;

  @ApiPropertyOptional({
    type: String,
    format: "date-time",
    description: "Exact updatedAt from the branding snapshot, in UTC with milliseconds."
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;

  @IsOptional()
  @IsString()
  brandNameAr?: string;

  @IsOptional()
  @IsString()
  brandNameEn?: string;

  @IsOptional()
  @IsString()
  brandShortDescriptionAr?: string;

  @IsOptional()
  @IsString()
  brandShortDescriptionEn?: string;

  @IsOptional()
  @IsString()
  brandSlug?: string;

  @IsOptional()
  @IsString()
  primaryLogoMediaId?: string;

  @IsOptional()
  @IsString()
  secondaryLogoMediaId?: string;

  @IsOptional()
  @IsString()
  lightLogoMediaId?: string;

  @IsOptional()
  @IsString()
  darkLogoMediaId?: string;

  @IsOptional()
  @IsString()
  faviconMediaId?: string;

  @IsOptional()
  @IsString()
  defaultOgImageMediaId?: string;

  @IsOptional()
  @IsString()
  primaryColor?: string;

  @IsOptional()
  @IsString()
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  accentColor?: string;

  @IsOptional()
  @IsString()
  backgroundColor?: string;

  @IsOptional()
  @IsString()
  textColor?: string;

  @IsOptional()
  @IsString()
  fontFamily?: string;

  @IsOptional()
  @IsString()
  buttonRadius?: string;

  @IsOptional()
  @IsString()
  companyProfileMediaId?: string;

  @IsOptional()
  @ApiPropertyOptional({ type: "object", additionalProperties: true })
  @IsObject()
  themeConfig?: Record<string, unknown>;

  @IsOptional()
  @ApiPropertyOptional({ type: "object", additionalProperties: true })
  @IsObject()
  headerConfig?: Record<string, unknown>;
}

export class CreateExternalLinkDto {
  @IsString()
  key!: string;

  @IsString()
  type!: string;

  @IsOptional()
  @IsString()
  labelAr?: string;

  @IsOptional()
  @IsString()
  labelEn?: string;

  @IsOptional()
  @IsString()
  url?: string | null;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(["ACTIVE", "DRAFT", "ARCHIVED"])
  status?: string;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  openInNewTab?: boolean;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  visibleInAr?: boolean;

  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  visibleInEn?: boolean;
}

export class UpdateExternalLinkDto extends CreateExternalLinkDto {
  @ValidateIf((_dto, value) => value !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}
