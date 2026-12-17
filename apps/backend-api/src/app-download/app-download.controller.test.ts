import "reflect-metadata";

import { HEADERS_METADATA, METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { RequestMethod } from "@nestjs/common";
import { validate } from "class-validator";
import { describe, expect, it, vi } from "vitest";

import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { AppDownloadMetricsController } from "./app-download.metrics.controller.js";
import { AppDownloadPublicController } from "./app-download.public.controller.js";
import { AppDownloadMetricsParamsDto, PublicAppDownloadParamsDto } from "./dto/app-download.dto.js";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";

function headersFor(handler: object) {
  return Reflect.getMetadata(HEADERS_METADATA, handler) as Array<{ name: string; value: string }>;
}

describe("app download controller contracts", () => {
  it("accepts only UUID public IDs and UUID-or-defaults Admin subjects", async () => {
    const publicParams = Object.assign(new PublicAppDownloadParamsDto(), { pageWidgetId });
    const publicInvalid = Object.assign(new PublicAppDownloadParamsDto(), {
      pageWidgetId: `${pageWidgetId}-defaults`
    });
    const metricPage = Object.assign(new AppDownloadMetricsParamsDto(), {
      subjectId: pageWidgetId
    });
    const metricDefaults = Object.assign(new AppDownloadMetricsParamsDto(), {
      subjectId: `${pageWidgetId}-defaults`
    });
    const metricInvalid = Object.assign(new AppDownloadMetricsParamsDto(), {
      subjectId: `${pageWidgetId}-defaults/anything`
    });

    expect(await validate(publicParams)).toHaveLength(0);
    expect(await validate(publicInvalid)).not.toHaveLength(0);
    expect(await validate(metricPage)).toHaveLength(0);
    expect(await validate(metricDefaults)).toHaveLength(0);
    expect(await validate(metricInvalid)).not.toHaveLength(0);
  });

  it("exposes only public scan/options GET routes with no-store metadata", () => {
    expect(Reflect.getMetadata(PATH_METADATA, AppDownloadPublicController)).toBe(
      "public/app-download"
    );
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, AppDownloadPublicController)).toBe(true);
    expect(Reflect.getMetadata(PATH_METADATA, AppDownloadPublicController.prototype.scan)).toBe(
      ":pageWidgetId/scan"
    );
    expect(Reflect.getMetadata(PATH_METADATA, AppDownloadPublicController.prototype.options)).toBe(
      ":pageWidgetId/options"
    );
    expect(Reflect.getMetadata(METHOD_METADATA, AppDownloadPublicController.prototype.scan)).toBe(
      RequestMethod.GET
    );
    expect(headersFor(AppDownloadPublicController.prototype.scan)).toContainEqual({
      name: "Cache-Control",
      value: "no-store"
    });
    expect(headersFor(AppDownloadPublicController.prototype.options)).toContainEqual({
      name: "Cache-Control",
      value: "no-store"
    });
  });

  it("protects the metrics route with app_download.read", () => {
    expect(Reflect.getMetadata(PATH_METADATA, AppDownloadMetricsController)).toBe(
      "cms/app-download-metrics"
    );
    expect(
      Reflect.getMetadata(PERMISSIONS_KEY, AppDownloadMetricsController.prototype.metrics)
    ).toEqual(["app_download.read"]);
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, AppDownloadMetricsController)).not.toBe(true);
  });

  it("delegates only the Section ID and user-agent to the service", async () => {
    const service = {
      scan: vi.fn().mockResolvedValue({ platform: "other" }),
      options: vi.fn().mockResolvedValue({ iosUrl: "https://apple.example" }),
      metrics: vi.fn().mockResolvedValue({ available: false })
    };
    const publicController = new AppDownloadPublicController(
      service as unknown as ConstructorParameters<typeof AppDownloadPublicController>[0]
    );
    const metricsController = new AppDownloadMetricsController(
      service as unknown as ConstructorParameters<typeof AppDownloadMetricsController>[0]
    );

    await publicController.scan({ pageWidgetId }, "device-agent");
    await publicController.options({ pageWidgetId });
    await metricsController.metrics({ subjectId: pageWidgetId });

    expect(service.scan).toHaveBeenCalledWith(pageWidgetId, "device-agent");
    expect(service.options).toHaveBeenCalledWith(pageWidgetId);
    expect(service.metrics).toHaveBeenCalledWith(pageWidgetId);
  });
});
