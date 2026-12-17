import { Controller, Get, Header, Inject } from "@nestjs/common";
import { Public } from "../common/decorators/permissions.decorator.js";
import { PublicWarmupManifestService } from "./public-warmup-manifest.service.js";
@Public()
@Controller("internal")
export class PublicWarmupController {
  constructor(
    @Inject(PublicWarmupManifestService) private readonly warmup: PublicWarmupManifestService
  ) {}
  @Get("public-warmup-manifest")
  @Header("Cache-Control", "no-store")
  manifest() {
    return this.warmup.manifest();
  }
}
