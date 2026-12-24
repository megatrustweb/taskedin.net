import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { AddSectionDto } from "../../shared/add-section.dto.js";

export class TemplateSectionParamsDto {
  @IsUUID()
  id!: string;

  @IsUUID()
  sectionId!: string;
}

export class AddTemplateSectionDto extends AddSectionDto {}

export class UpdateOwnedSectionDto {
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

export class SectionVersionPreconditionsDto {
  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;

  @IsInt()
  @Min(1)
  expectedSectionVersion!: number;
}

const queryVersion = ({ value }: { value: unknown }) =>
  typeof value === "string" && /^\d{1,10}$/u.test(value) && Number(value) <= 2_147_483_647
    ? Number(value)
    : value;

export class RemoveTemplateSectionQueryDto extends SectionVersionPreconditionsDto {
  @Transform(queryVersion)
  declare expectedOwnerVersion: number;

  @Transform(queryVersion)
  declare expectedSectionVersion: number;
}

export class SetSectionVisibilityDto extends SectionVersionPreconditionsDto {
  @IsBoolean()
  visible!: boolean;
}

export class ReorderSectionEntryDto {
  @IsUUID()
  id!: string;

  @IsInt()
  @Min(0)
  ordering!: number;
}

export class ReorderSectionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ReorderSectionEntryDto)
  sections!: ReorderSectionEntryDto[];

  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;
}
