import { Transform, Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength
} from "class-validator";
import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { pagePurposeValues, type PagePurpose } from "@taskedin/shared-types-validation";

export const templatesPageSizeOptions = [10, 20, 50, 100] as const;
const templateStatusValues = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class TemplateIdParamDto {
  @IsUUID()
  id!: string;
}

export class TemplateKeyAvailabilityQueryDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  key!: string;

  @IsOptional()
  @IsUUID()
  excludeId?: string;
}

export class ListTemplatesQueryDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(pagePurposeValues)
  purpose?: PagePurpose;

  @IsOptional()
  @IsIn(templateStatusValues)
  status?: (typeof templateStatusValues)[number];

  @IsOptional()
  @IsIn(["SYSTEM", "CUSTOM"])
  kind?: "SYSTEM" | "CUSTOM";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(templatesPageSizeOptions)
  pageSize: (typeof templatesPageSizeOptions)[number] = 20;
}

export class TemplateMutableMetadataDto {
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

  @ApiPropertyOptional({ type: String, maxLength: 500 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descriptionAr?: string;

  @ApiPropertyOptional({ type: String, maxLength: 500 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descriptionEn?: string;
}

export class TemplateMetadataDto extends TemplateMutableMetadataDto {
  @ApiProperty({ type: String, maxLength: 80 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  key!: string;
}

export class CreateTemplateDto extends TemplateMetadataDto {
  @ApiProperty({ type: String, enum: pagePurposeValues })
  @IsIn(pagePurposeValues)
  purpose!: PagePurpose;
}

export class UpdateTemplateMetadataDto extends PartialType(TemplateMutableMetadataDto) {}

export class UpdateTemplateDto extends UpdateTemplateMetadataDto {
  @ApiPropertyOptional({ type: String, maxLength: 80 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  key?: string;

  @ApiPropertyOptional({ type: String, enum: pagePurposeValues })
  @IsOptional()
  @IsIn(pagePurposeValues)
  purpose?: PagePurpose;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class DuplicateTemplateDto extends TemplateMetadataDto {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class SetTemplateStatusDto {
  @ApiProperty({ type: String, enum: templateStatusValues })
  @IsIn(templateStatusValues)
  status!: (typeof templateStatusValues)[number];

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
