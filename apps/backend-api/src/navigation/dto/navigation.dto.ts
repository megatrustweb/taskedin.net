import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from "class-validator";
import { Transform, Type } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class CreateNavigationItemDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  labelAr!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  labelEn!: string;

  @IsOptional() @IsUUID() pageId?: string | null;
  @IsOptional() @IsUUID() externalLinkId?: string | null;
  @IsOptional() @IsString() @MaxLength(2048) url?: string | null;
  @IsOptional() @IsUUID() parentId?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(1000000) ordering?: number;
  @IsOptional() @IsBoolean() visibleInAr?: boolean;
  @IsOptional() @IsBoolean() visibleInEn?: boolean;
  @IsOptional()
  @ApiPropertyOptional({ type: "object", additionalProperties: true })
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateNavigationItemDto extends CreateNavigationItemDto {
  @IsInt() @Min(1) expectedVersion!: number;
}
export class ReorderNavigationItemDto {
  @IsUUID() id!: string;
  @IsInt() @Min(0) @Max(1000000) ordering!: number;
  @IsInt() @Min(1) expectedVersion!: number;
}
export class ReorderNavigationDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ReorderNavigationItemDto)
  items!: ReorderNavigationItemDto[];
}

export class DeleteNavigationItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
