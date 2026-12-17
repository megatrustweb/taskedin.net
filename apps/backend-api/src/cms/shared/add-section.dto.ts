import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  featureDetailLayoutSchema,
  type FeatureDetailLayout
} from "@taskedin/shared-types-validation";
import { IsIn, IsInt, IsUUID, Min, ValidateIf } from "class-validator";

export class AddSectionDto {
  @IsUUID()
  blockDefinitionId!: string;

  @IsInt()
  @Min(1)
  expectedOwnerVersion!: number;

  @ApiPropertyOptional({ enum: featureDetailLayoutSchema.options })
  @ValidateIf((_owner, value) => value !== undefined)
  @IsIn(featureDetailLayoutSchema.options)
  featureDetailLayout?: FeatureDetailLayout;
}
