import { Global, Module } from "@nestjs/common";

import { PublicReadCacheService } from "./public-read-cache.service.js";
import { PublicContentInvalidationService } from "./public-content-invalidation.service.js";

@Global()
@Module({
  providers: [PublicReadCacheService, PublicContentInvalidationService],
  exports: [PublicReadCacheService, PublicContentInvalidationService]
})
export class PublicReadCacheModule {}
