import { Body, Controller, Get, Header, Inject, Post, Query, Req } from "@nestjs/common";
import { ApiBody, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { PublicService } from "./public.service.js";
import {
  PublicBlogQueryDto,
  PublicLanguageQueryDto,
  PublicPageByPathQueryDto,
  PublicRedirectQueryDto,
  PublicServiceRequestDto
} from "./dto/public.dto.js";

const pageByPathQueryPipe = strictValidationPipe(PublicPageByPathQueryDto);
const languageQueryPipe = strictValidationPipe(PublicLanguageQueryDto);
const redirectQueryPipe = strictValidationPipe(PublicRedirectQueryDto);
const blogQueryPipe = strictValidationPipe(PublicBlogQueryDto);

@ApiTags("public")
@Public()
@Controller("public")
export class PublicController {
  constructor(@Inject(PublicService) private readonly publicService: PublicService) {}

  @Get("bootstrap")
  bootstrap() {
    return this.publicService.bootstrap();
  }

  @Get("page-by-path")
  pageByPath(@Query(pageByPathQueryPipe) query: PublicPageByPathQueryDto) {
    return this.publicService.pageByPath(query.path);
  }

  @Get("not-found")
  notFoundPage(@Query(languageQueryPipe) query: PublicLanguageQueryDto) {
    return this.publicService.notFoundPage(query.language);
  }

  @Get("pages/tree")
  pagesTree() {
    return this.publicService.pagesTree();
  }

  @Get("features")
  features() {
    return this.publicService.features();
  }

  @Get("blog")
  blog(@Query(blogQueryPipe) query: PublicBlogQueryDto) {
    return this.publicService.blog(query);
  }

  @Get("faqs")
  faqs() {
    return this.publicService.faqs();
  }

  @Get("onboarding")
  onboarding() {
    return this.publicService.onboarding();
  }

  @Get("pricing")
  @Header("Cache-Control", "no-store")
  pricing() {
    return this.publicService.pricing();
  }

  @Get("request-types")
  requestTypes() {
    return this.publicService.requestTypes();
  }

  @Get("redirect")
  redirect(@Query(redirectQueryPipe) query: PublicRedirectQueryDto) {
    return this.publicService.redirectByPath(query.path, query.language);
  }

  @Post("forms/service-request")
  @Throttle({
    default: {
      limit: () => Number(process.env.PUBLIC_FORM_RATE_LIMIT_LIMIT ?? 10),
      ttl: () => Number(process.env.PUBLIC_FORM_RATE_LIMIT_TTL ?? 60) * 1000
    }
  })
  @ApiBody({ type: PublicServiceRequestDto })
  createServiceRequest(
    @Body(strictValidationPipe(PublicServiceRequestDto)) dto: PublicServiceRequestDto,
    @Req() request: Request
  ) {
    return this.publicService.createServiceRequest(dto, request.ip);
  }
}
