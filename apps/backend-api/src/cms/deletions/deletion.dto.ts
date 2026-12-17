import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsUUID, Matches, ValidateIf } from "class-validator";

const kinds = ["page", "featureCategory", "blogCategory", "blogTag"] as const;
const modes = ["delete", "move", "unassign", "cascade"] as const;

export class DeletionSubjectDto {
  @ApiProperty({ enum: kinds })
  @IsIn(kinds)
  kind!: (typeof kinds)[number];

  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  id!: string;
}

export class ConfirmDeletionDto extends DeletionSubjectDto {
  @ApiProperty({ enum: modes })
  @IsIn(modes)
  mode!: (typeof modes)[number];

  @ApiProperty({ type: String, minLength: 64, maxLength: 64 })
  @Matches(/^[0-9a-f]{64}$/)
  token!: string;

  @ApiPropertyOptional({ type: String, format: "uuid" })
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  targetId?: string;
}
