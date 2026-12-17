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
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export const popupLeadPageSizeOptions = [10, 20, 50, 100, 200] as const;
export const popupLeadStatusValues = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;
export const popupLeadSortOptions = ["createdAt", "updatedAt"] as const;
const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export type PopupLeadStatus = (typeof popupLeadStatusValues)[number];

export class PopupLeadIdParamDto {
  @IsUUID()
  id!: string;
}

export class SearchPopupLeadsDto {
  @ApiPropertyOptional({ type: String, maxLength: 160 })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  q?: string;

  @ApiPropertyOptional({ enum: popupLeadStatusValues })
  @IsOptional()
  @IsIn(popupLeadStatusValues)
  status?: PopupLeadStatus;

  @ApiPropertyOptional({ type: String, format: "uuid" })
  @IsOptional()
  @IsUUID()
  popupCampaignId?: string;

  @ApiProperty({ type: Number, minimum: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiProperty({ enum: popupLeadPageSizeOptions, default: 20 })
  @Type(() => Number)
  @IsIn(popupLeadPageSizeOptions)
  pageSize: (typeof popupLeadPageSizeOptions)[number] = 20;

  @ApiProperty({ enum: popupLeadSortOptions, default: "createdAt" })
  @IsIn(popupLeadSortOptions)
  sort: (typeof popupLeadSortOptions)[number] = "createdAt";

  @ApiProperty({ enum: ["asc", "desc"], default: "desc" })
  @IsIn(["asc", "desc"])
  direction: "asc" | "desc" = "desc";
}

export class UpdatePopupLeadStatusDto {
  @ApiProperty({ enum: popupLeadStatusValues })
  @IsIn(popupLeadStatusValues)
  status!: PopupLeadStatus;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
