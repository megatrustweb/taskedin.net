import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { applicationVersions } from "./application-versions.js";
import { shouldExposeOpenApi, type OpenApiAppEnvironment } from "./openapi-policy.js";

export function registerOpenApi(
  app: INestApplication,
  options: { appEnvironment: OpenApiAppEnvironment; enabled: boolean; apiPrefix: string }
): boolean {
  if (!shouldExposeOpenApi(options)) return false;

  const documentConfig = new DocumentBuilder()
    .setTitle("Taskedin CMS Backend API")
    .setDescription("Staff-only Admin CMS backend APIs for Taskedin.")
    .setVersion(applicationVersions.api)
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, documentConfig);
  SwaggerModule.setup(`${options.apiPrefix}/docs`, app, document);
  return true;
}
