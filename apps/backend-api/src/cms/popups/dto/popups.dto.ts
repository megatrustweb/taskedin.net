import { Transform, Type } from "class-transformer";
import {
  ArrayUnique,
  IsArray,
  IsDefined,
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
  ValidateIf,
  ValidateNested
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type {
  PopupCampaignConfig,
  PopupCampaignKind,
  PopupCampaignStatus,
  PopupCampaignWrite,
  PopupTargetMode
} from "@taskedin/shared-types-validation";

export const popupsPageSizeOptions = [10, 20, 50, 100, 200] as const;
export const popupSortOptions = [
  "updatedAt",
  "nameEn",
  "status",
  "targetMode",
  "delayMs",
  "priority"
] as const;
const popupStatusValues = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
const popupKindValues = ["OFFER", "CONTACT_FORM"] as const;
const popupTargetModeValues = ["ALL_PAGES", "SELECTED_PAGES"] as const;
const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class PopupIdParamDto {
  @IsUUID()
  id!: string;
}

export class ListPopupsQueryDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsIn(popupStatusValues)
  status?: PopupCampaignStatus;

  @IsOptional()
  @IsIn(popupTargetModeValues)
  targetMode?: PopupTargetMode;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(popupsPageSizeOptions)
  pageSize: (typeof popupsPageSizeOptions)[number] = 20;

  @IsIn(popupSortOptions)
  sort: (typeof popupSortOptions)[number] = "updatedAt";

  @IsIn(["asc", "desc"])
  direction: "asc" | "desc" = "desc";
}

class PopupWriteFieldsDto {
  @ApiProperty({ type: String, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameAr!: string;

  @ApiProperty({ type: String, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameEn!: string;

  @ApiProperty({ enum: popupTargetModeValues })
  @IsIn(popupTargetModeValues)
  targetMode!: PopupTargetMode;

  @ApiProperty({ type: [String], format: "uuid" })
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  targetPageIds!: string[];

  @ApiProperty({ type: Number, minimum: 0, maximum: 1000 })
  @IsInt()
  @Min(0)
  @Max(1000)
  priority!: number;

  @ApiProperty({ type: Number, minimum: 0, maximum: 60000, default: 3000 })
  @IsInt()
  @Min(0)
  @Max(60_000)
  delayMs!: number;

  @ApiProperty({ type: "object", additionalProperties: true })
  @IsObject()
  contentAr!: PopupCampaignWrite["contentAr"];

  @ApiProperty({ type: "object", additionalProperties: true })
  @IsObject()
  contentEn!: PopupCampaignWrite["contentEn"];

  @ApiProperty({ type: "object", additionalProperties: true })
  @IsObject()
  config!: PopupCampaignConfig;

  @ApiPropertyOptional({ type: String, format: "uuid", nullable: true })
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  sharedMediaId!: string | null;

  @ApiPropertyOptional({ type: String, format: "uuid", nullable: true })
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  mediaIdAr!: string | null;

  @ApiPropertyOptional({ type: String, format: "uuid", nullable: true })
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  mediaIdEn!: string | null;
}

export class CreatePopupDto extends PopupWriteFieldsDto {
  @ApiPropertyOptional({ enum: popupKindValues, default: "OFFER" })
  @IsOptional()
  @IsIn(popupKindValues)
  kind: PopupCampaignKind = "OFFER";
}

export class UpdatePopupDto extends PopupWriteFieldsDto {
  @ApiProperty({ enum: popupKindValues })
  @IsDefined()
  @IsIn(popupKindValues)
  kind!: PopupCampaignKind;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class PopupTypeParamDto {
  @ApiProperty({ enum: popupKindValues })
  @IsIn(popupKindValues)
  kind!: PopupCampaignKind;
}

export class WritePopupTypeDefaultsDto {
  @ApiProperty({ type: Number, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2_147_483_646)
  expectedVersion!: number;

  @ApiProperty({ type: CreatePopupDto })
  @IsObject()
  @Type(() => CreatePopupDto)
  @ValidateNested()
  defaults!: CreatePopupDto;
}

export class DuplicatePopupDto {
  @ApiProperty({ type: String, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameAr!: string;

  @ApiProperty({ type: String, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  nameEn!: string;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class PopupVersionDto {
  @ApiProperty({ type: Number, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class PopupVersionQueryDto extends PopupVersionDto {}

export class CheckPopupTargetConflictsDto {
  @ApiPropertyOptional({ type: String, format: "uuid" })
  @IsOptional()
  @IsUUID()
  campaignId?: string;

  @ApiProperty({ enum: popupTargetModeValues })
  @IsIn(popupTargetModeValues)
  targetMode!: PopupTargetMode;

  @ApiProperty({ type: [String], format: "uuid" })
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  targetPageIds!: string[];
}
