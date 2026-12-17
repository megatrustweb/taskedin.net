import { Transform, Type } from "class-transformer";
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min
} from "class-validator";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class AuditIdParamDto {
  @IsUUID() id!: string;
}

export class ListAuditQueryDto {
  @IsOptional() @IsIn(["createdAt", "actor", "action", "entityType"]) sortBy?:
    | "createdAt"
    | "actor"
    | "action"
    | "entityType";
  @IsOptional() @IsIn(["asc", "desc"]) sortDirection?: "asc" | "desc";
  @IsOptional() @IsUUID() actorId?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(120) action?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(120) entityType?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(160) entityId?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsIn([10, 20, 50, 100]) pageSize: 10 | 20 | 50 | 100 = 20;
}
