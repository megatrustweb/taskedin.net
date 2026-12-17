import { Transform } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateBy
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import type { PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
const phonePattern = /^[0-9+().\- ]+$/;
const IsSafePlainText = () =>
  ValidateBy({
    name: "isSafePlainText",
    validator: {
      validate(value: unknown) {
        if (typeof value !== "string" || value.includes("<") || value.includes(">")) return false;
        return [...value].every((character) => {
          const code = character.charCodeAt(0);
          return code > 31 && (code < 127 || code > 159);
        });
      }
    }
  });

export class PublicPopupLeadDto implements PopupLeadSubmissionInput {
  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  popupCampaignId!: string;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  campaignPublicRevision!: number;

  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  pageId!: string;

  @ApiProperty({ enum: ["ar", "en"] })
  @IsIn(["ar", "en"])
  language!: "ar" | "en";

  @ApiProperty({ type: String, format: "uuid" })
  @IsUUID()
  idempotencyKey!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 80 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @IsSafePlainText()
  firstName!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 80 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @IsSafePlainText()
  lastName!: string;

  @ApiProperty({ type: String, minLength: 7, maxLength: 30 })
  @Transform(trim)
  @IsString()
  @MinLength(7)
  @MaxLength(30)
  @Matches(phonePattern)
  phone!: string;

  @ApiProperty({ type: String, format: "email", maxLength: 220 })
  @Transform(trim)
  @IsString()
  @MaxLength(220)
  @IsSafePlainText()
  @IsEmail()
  email!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  @IsSafePlainText()
  companyName!: string;

  @ApiProperty({ type: String, minLength: 2, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  @IsSafePlainText()
  role!: string;
}
