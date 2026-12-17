import { ApiProperty } from "@nestjs/swagger";
import { IsIn, IsUUID } from "class-validator";

export class PublicCustomCodeParamsDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID("4")
  pageWidgetId!: string;
}

export class PublicCustomCodeQueryDto {
  @ApiProperty({ enum: ["ar", "en"] })
  @IsIn(["ar", "en"])
  language!: "ar" | "en";
}
