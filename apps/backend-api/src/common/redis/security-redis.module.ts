import { Global, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { SecurityRedisClient } from "./security-redis.client.js";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: SecurityRedisClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new SecurityRedisClient(config.get<string>("REDIS_URL")?.trim() || undefined)
    }
  ],
  exports: [SecurityRedisClient]
})
export class SecurityRedisModule {}
