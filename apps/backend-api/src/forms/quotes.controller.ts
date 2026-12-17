import { Body, Controller, Get, Inject, Param, Patch, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { quoteStages, type QuoteStage } from "@taskedin/shared-types-validation";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { QuotesService } from "./quotes.service.js";

export class QuoteListDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @Type(() => Number)
  @IsIn([10, 20, 50, 100, 200])
  pageSize = 10;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  plan?: string;

  @IsOptional()
  @IsIn(quoteStages)
  stage?: QuoteStage;

  @IsIn(["createdAt", "fullName", "companyName", "quoteStatus", "updatedAt"])
  sort: "createdAt" | "fullName" | "companyName" | "quoteStatus" | "updatedAt" = "createdAt";

  @IsIn(["asc", "desc"])
  order: "asc" | "desc" = "desc";
}

export class QuoteStageDto {
  @IsIn(quoteStages)
  stage!: QuoteStage;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

@ApiTags("forms")
@ApiBearerAuth()
@Controller("forms/quotes")
export class QuotesController {
  constructor(@Inject(QuotesService) private readonly quotes: QuotesService) {}

  @Get()
  @RequirePermissions("quotes.read")
  list(@Query(strictValidationPipe(QuoteListDto)) query: QuoteListDto) {
    return this.quotes.list(query);
  }

  @Get(":id")
  @RequirePermissions("quotes.read")
  detail(@Param("id") id: string) {
    return this.quotes.detail(id);
  }

  @Patch(":id/status")
  @RequirePermissions("quotes.write")
  update(
    @Param("id") id: string,
    @Body(strictValidationPipe(QuoteStageDto)) dto: QuoteStageDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.quotes.update(id, dto, actor.id);
  }
}
