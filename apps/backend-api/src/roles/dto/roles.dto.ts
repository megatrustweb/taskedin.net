import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength
} from "class-validator";
import { ApiProperty, ApiPropertyOptional, OmitType } from "@nestjs/swagger";
import {
  permissionCatalogue,
  permissionModules,
  type PermissionKey,
  type PermissionModuleKey
} from "@taskedin/shared-types-validation";

const permissionKeys = permissionCatalogue.map(({ key }) => key);
const permissionModuleKeys = permissionModules.map(({ key }) => key);
const pageSizes = [10, 20, 50, 100] as const;
const normalize = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().replace(/\s+/gu, " ") : value;

export class RoleIdParamDto {
  @IsUUID()
  id!: string;
}

export class ListRolesQueryDto {
  @Transform(normalize)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(["SYSTEM", "CUSTOM"])
  kind?: "SYSTEM" | "CUSTOM";

  @IsOptional()
  @IsIn(["ASSIGNED", "UNASSIGNED"])
  assignment?: "ASSIGNED" | "UNASSIGNED";

  @IsOptional()
  @IsIn(permissionModuleKeys)
  module?: PermissionModuleKey;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(pageSizes)
  pageSize: (typeof pageSizes)[number] = 20;
}

export class CreateRoleDto {
  @ApiProperty({ type: String, minLength: 2, maxLength: 120 })
  @Transform(normalize)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameAr!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 120 })
  @Transform(normalize)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameEn!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 500 })
  @Transform(normalize)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ type: String, format: "uuid" })
  @IsOptional()
  @IsUUID()
  sourceRoleId?: string;

  @ApiProperty({ type: [String], enum: permissionKeys })
  @IsArray()
  @ArrayMaxSize(permissionKeys.length)
  @ArrayUnique()
  @IsString({ each: true })
  permissionKeys!: PermissionKey[];
}

export class UpdateRoleDto extends OmitType(CreateRoleDto, ["sourceRoleId"] as const) {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class DeleteRoleDto {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @ApiPropertyOptional({ type: String, format: "uuid" })
  @IsOptional()
  @IsUUID()
  replacementRoleId?: string;
}
