import { Transform, Type } from "class-transformer";
import {
  IsIn,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { blockFamilies, type BlockFamily } from "@taskedin/shared-types-validation";

export const blocksPageSizeOptions = [10, 20, 50, 100] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
const strictBoolean = ({ value }: { value: unknown }) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return value;
};

export class BlockIdParamDto {
  @IsUUID()
  id!: string;
}

export class ListBlocksQueryDto {
  @ApiPropertyOptional({ enum: Object.keys(blockFamilies) })
  @Transform(trim)
  @IsOptional()
  @IsIn(Object.keys(blockFamilies))
  family?: BlockFamily;

  @ApiPropertyOptional({ type: Boolean, default: false })
  @Transform(strictBoolean)
  @IsOptional()
  @IsBoolean()
  includePreview?: boolean = false;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @IsOptional()
  @IsIn(["DRAFT", "ACTIVE", "ARCHIVED"])
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";

  @IsOptional()
  @IsUUID()
  pageId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(blocksPageSizeOptions)
  pageSize: (typeof blocksPageSizeOptions)[number] = 20;
}

export class BlockUsageQueryDto {
  @ApiPropertyOptional({ type: Number, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ enum: blocksPageSizeOptions, default: 10 })
  @Type(() => Number)
  @IsIn(blocksPageSizeOptions)
  pageSize: (typeof blocksPageSizeOptions)[number] = 10;
}

export class UpdateBlockDefaultsDto {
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

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class SetBlockStatusDto {
  @ApiProperty({ enum: ["ACTIVE", "ARCHIVED"] })
  @IsIn(["ACTIVE", "ARCHIVED"])
  status!: "ACTIVE" | "ARCHIVED";

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
