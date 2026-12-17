import { Body, Controller, Inject, Post, ValidationPipe } from "@nestjs/common";
import { ApiBody, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../common/decorators/permissions.decorator.js";
import { PublicPopupLeadDto } from "./dto/public-popup-lead.dto.js";
import { PopupLeadSubmissionService } from "./popup-lead-submission.service.js";

@ApiTags("public-popup-leads")
@Public()
@Controller("public/popup-leads")
export class PublicPopupLeadsController {
  constructor(
    @Inject(PopupLeadSubmissionService)
    private readonly popupLeads: PopupLeadSubmissionService
  ) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiBody({ type: PublicPopupLeadDto })
  submit(
    @Body(
      new ValidationPipe({
        expectedType: PublicPopupLeadDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    dto: PublicPopupLeadDto
  ) {
    return this.popupLeads.submit(dto);
  }
}
