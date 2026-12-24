import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { AppModule } from "./app.module.js";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter.js";
import { safeValidationException } from "./common/validation/safe-validation-error.js";
import { registerLocalMediaStaticAssets } from "./media/local-media-static.js";
import { parseTrustedProxyHops } from "./config/trusted-proxy.js";
import { registerEditorialParser } from "./config/editorial-body-parser.js";
import { registerOpenApi } from "./config/openapi-bootstrap.js";
import type { OpenApiAppEnvironment } from "./config/openapi-policy.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const apiPrefix = "api/v1";

  app.set("trust proxy", parseTrustedProxyHops(config.get<string>("TRUST_PROXY_HOPS")));
  app.setGlobalPrefix(apiPrefix);
  app.use(helmet());
  registerLocalMediaStaticAssets(app, config.get<string>("MEDIA_LOCAL_UPLOAD_DIR"));
  app.enableCors({
    origin: config
      .getOrThrow<string>("CORS_ORIGINS")
      .split(",")
      .map((origin) => origin.trim()),
    credentials: true
  });
  registerEditorialParser(app, apiPrefix);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: safeValidationException
    })
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  registerOpenApi(app, {
    apiPrefix,
    appEnvironment: config.getOrThrow<OpenApiAppEnvironment>("APP_ENV"),
    enabled: config.getOrThrow<string>("SWAGGER_ENABLED") === "true"
  });

  await app.listen(config.getOrThrow<number>("PORT"));
}

void bootstrap();
