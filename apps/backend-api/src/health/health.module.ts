import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";
import { PrismaService } from "../database/prisma.service.js";
import { HealthController } from "./health.controller.js";
import {
  READINESS_DATABASE,
  READINESS_REDIS_FACTORY,
  READINESS_REDIS_URL,
  ReadinessService,
  type ReadinessRedisFactory
} from "./readiness.service.js";

@Module({
  controllers: [HealthController],
  providers: [
    ReadinessService,
    {
      provide: READINESS_DATABASE,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        probe: async () => {
          await prisma.$queryRaw`SELECT 1`;
        }
      })
    },
    {
      provide: READINESS_REDIS_URL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => config.get<string>("REDIS_URL")
    },
    {
      provide: READINESS_REDIS_FACTORY,
      useValue: ((url: string) =>
        new Redis(url, {
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 0,
          connectTimeout: 2_000,
          retryStrategy: () => null
        })) satisfies ReadinessRedisFactory
    }
  ]
})
export class HealthModule {}
