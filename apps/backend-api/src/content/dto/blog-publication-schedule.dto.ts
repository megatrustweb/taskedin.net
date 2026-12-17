import { ApiProperty } from "@nestjs/swagger";
import { IsInt, IsISO8601, Matches, Max, Min, ValidateIf } from "class-validator";

export class BlogPublicationScheduleDto {
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  @ValidateIf((_dto, value) => value !== null)
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u
  )
  scheduledAt!: string | null;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  expectedPageVersion!: number;
}
