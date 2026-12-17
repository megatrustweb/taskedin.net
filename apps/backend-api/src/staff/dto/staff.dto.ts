import { Transform, Type } from "class-transformer";
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

const staffStatuses = ["ACTIVE", "DISABLED", "ARCHIVED"] as const;
const pageSizes = [10, 20, 50, 100] as const;
const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().replace(/\s+/gu, " ") : value;
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class StaffIdParamDto {
  @IsUUID()
  id!: string;
}

export class ListStaffQueryDto {
  @Transform(normalizeText)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(staffStatuses)
  status?: (typeof staffStatuses)[number];

  @IsOptional()
  @IsUUID()
  roleId?: string;

  @IsOptional()
  @IsIn(["SYSTEM", "CUSTOM"])
  roleKind?: "SYSTEM" | "CUSTOM";

  @IsOptional()
  @IsIn(["HAS_LOGIN", "NEVER_LOGGED_IN"])
  lastLogin?: "HAS_LOGIN" | "NEVER_LOGGED_IN";

  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @IsOptional()
  @IsIn(["displayName", "email", "status", "lastLoginAt", "createdAt", "updatedAt"])
  sortBy: "displayName" | "email" | "status" | "lastLoginAt" | "createdAt" | "updatedAt" =
    "createdAt";

  @IsOptional()
  @IsIn(["asc", "desc"])
  sortDirection: "asc" | "desc" = "desc";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsIn(pageSizes)
  pageSize: (typeof pageSizes)[number] = 20;
}

export class CreateStaffDto {
  @ApiProperty({ type: String, format: "email", maxLength: 254 })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 120 })
  @Transform(normalizeText)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  roleId!: string;

  @ApiPropertyOptional({ type: String, minLength: 12, maxLength: 256 })
  @IsOptional()
  @IsString()
  @MinLength(12)
  @MaxLength(256)
  temporaryPassword?: string;
}

export class UpdateStaffDto {
  @ApiProperty({ type: String, format: "email", maxLength: 254 })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 120 })
  @Transform(normalizeText)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  roleId!: string;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class StaffStatusMutationDto {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
