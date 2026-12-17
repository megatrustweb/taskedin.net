import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from "class-validator";
import { Type } from "class-transformer";

export class CreateFooterSectionDto {
  @IsOptional() @IsString() @MaxLength(500) titleAr?: string | null;
  @IsOptional() @IsString() @MaxLength(500) titleEn?: string | null;
  @IsObject() contentAr!: Record<string, unknown>;
  @IsObject() contentEn!: Record<string, unknown>;
  @IsOptional() @IsInt() @Min(0) @Max(1000000) ordering?: number;
  @IsOptional() @IsBoolean() visibleInAr?: boolean;
  @IsOptional() @IsBoolean() visibleInEn?: boolean;
}
export class UpdateFooterSectionDto extends CreateFooterSectionDto {
  @IsInt() @Min(1) expectedVersion!: number;
}
export class ReorderFooterItemDto {
  @IsUUID() id!: string;
  @IsInt() @Min(0) @Max(1000000) ordering!: number;
  @IsInt() @Min(1) expectedVersion!: number;
}
export class ReorderFooterDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ReorderFooterItemDto)
  sections!: ReorderFooterItemDto[];
}
