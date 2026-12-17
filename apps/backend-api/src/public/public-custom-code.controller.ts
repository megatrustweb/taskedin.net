import { Controller, Get, Header, Inject, Param, Query, ValidationPipe } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../common/decorators/permissions.decorator.js";
import {
  PublicCustomCodeParamsDto,
  PublicCustomCodeQueryDto
} from "./dto/public-custom-code.dto.js";
import { PublicCustomCodeService } from "./public-custom-code.service.js";

function strictPipe(expectedType: new () => object) {
  return new ValidationPipe({
    expectedType,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });
}

@ApiTags("public-custom-code")
@Public()
@Throttle({ default: { limit: 1000, ttl: 60_000 } })
@Controller("public/custom-code")
export class PublicCustomCodeController {
  constructor(
    @Inject(PublicCustomCodeService)
    private readonly customCode: PublicCustomCodeService
  ) {}

  @Get(":pageWidgetId")
  @Header("Cache-Control", "no-store")
  resolve(
    @Param(strictPipe(PublicCustomCodeParamsDto)) params: PublicCustomCodeParamsDto,
    @Query(strictPipe(PublicCustomCodeQueryDto)) query: PublicCustomCodeQueryDto
  ) {
    return this.customCode.resolve(params.pageWidgetId, query.language);
  }
}
