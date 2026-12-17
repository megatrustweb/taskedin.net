import { Controller, Get, Header, Inject, Query } from "@nestjs/common";
import { Public } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { PublicPageByPathQueryDto } from "./dto/public.dto.js";
import { PublicRouteResolutionService } from "./public-route-resolution.service.js";

@Public()
@Controller("public")
export class PublicRouteResolutionController {
  constructor(
    @Inject(PublicRouteResolutionService) private readonly resolution: PublicRouteResolutionService
  ) {}
  @Get("route-resolution")
  @Header("Cache-Control", "no-store")
  resolve(@Query(strictValidationPipe(PublicPageByPathQueryDto)) query: PublicPageByPathQueryDto) {
    return this.resolution.resolve(query.path);
  }
}
