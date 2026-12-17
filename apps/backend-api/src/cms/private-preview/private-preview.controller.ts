import { Body, Controller, Header, HttpCode, Inject, Param, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { PageDomainGuard } from "../pages/page-domain.guard.js";
import { PrivatePreviewOriginGuard } from "./private-preview-origin.guard.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { Public, RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PageIdParamDto } from "../pages/dto/pages.dto.js";
import { CreatePrivatePreviewDto, ReadPrivatePreviewDto } from "./private-preview.dto.js";
import { PrivatePreviewService } from "./private-preview.service.js";
import { PrivatePreviewStore } from "./private-preview.store.js";

@ApiTags("private-page-previews")
@Controller()
export class PrivatePreviewController {
  constructor(
    @Inject(PrivatePreviewService) private readonly previews: PrivatePreviewService,
    @Inject(PrivatePreviewStore) private readonly store: PrivatePreviewStore
  ) {}

  @Post("cms/pages/:id/private-preview")
  @RequirePermissions("pages.read", "pages.write")
  @UseGuards(PrivatePreviewOriginGuard, PageDomainGuard)
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  @ApiBearerAuth()
  @ApiBody({ type: CreatePrivatePreviewDto })
  @Header("Cache-Control", "private, no-store")
  create(
    @Param(strictValidationPipe(PageIdParamDto)) params: PageIdParamDto,
    @Body(strictValidationPipe(CreatePrivatePreviewDto)) input: CreatePrivatePreviewDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.previews.create(params.id, input, actor.permissions);
  }

  @Post("public/page-previews")
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 90, ttl: 60000 } })
  @ApiBody({ type: ReadPrivatePreviewDto })
  @Header("Cache-Control", "private, no-store")
  @Header("X-Robots-Tag", "noindex, nofollow, noarchive")
  @Header("Referrer-Policy", "no-referrer")
  read(@Body(strictValidationPipe(ReadPrivatePreviewDto)) input: ReadPrivatePreviewDto) {
    return this.store.read(input.token);
  }
}
