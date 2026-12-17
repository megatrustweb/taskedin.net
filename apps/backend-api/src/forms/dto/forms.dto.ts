import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf
} from "class-validator";

const supplied = () => ValidateIf((_record: unknown, value: unknown) => value !== undefined);
const trim = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value));
export const requestTypeKeyPattern = /^[a-z0-9][a-z0-9_-]{0,79}$/;

class RequestTypeFields {
  @ApiProperty({ type: String, minLength: 1, maxLength: 160 })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  labelAr!: string;

  @ApiProperty({ type: String, minLength: 1, maxLength: 160 })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  labelEn!: string;

  @ApiPropertyOptional({ type: "integer", minimum: 0, maximum: 2_147_483_647 })
  @supplied()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  ordering?: number;
}

export class CreateRequestTypeDto extends RequestTypeFields {
  @ApiProperty({ type: String, pattern: requestTypeKeyPattern.source })
  @IsString()
  @Matches(requestTypeKeyPattern)
  key!: string;
}

export class UpdateRequestTypeDto extends RequestTypeFields {
  @ApiProperty({ type: String, description: "Retain a legacy key or supply a valid new key." })
  @IsString()
  @Matches(/\S/)
  key!: string;

  @ApiPropertyOptional({ type: Boolean })
  @supplied()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: String, format: "date-time" })
  @supplied()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
  updatedAt?: string;
}

export class UpdateSubmissionStatusDto {
  @IsIn(["NEW", "IN_PROGRESS", "RESOLVED"])
  status!: "NEW" | "IN_PROGRESS" | "RESOLVED";
}
