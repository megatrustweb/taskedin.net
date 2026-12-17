import { IsUUID, Matches } from "class-validator";

const metricsSubjectPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:-defaults)?$/i;

export class PublicAppDownloadParamsDto {
  @IsUUID("4")
  pageWidgetId!: string;
}

export class AppDownloadMetricsParamsDto {
  @Matches(metricsSubjectPattern)
  subjectId!: string;
}
