import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { BlogPublicationScheduleController } from "./blog-publication-schedule.controller.js";
import { BlogPublicationScheduleDto } from "./dto/blog-publication-schedule.dto.js";

const pipe = strictValidationPipe(BlogPublicationScheduleDto);
const bodyMetadata = { type: "body", metatype: BlogPublicationScheduleDto } as const;

describe("Blog schedule HTTP contract", () => {
  it("requires both Blog publication and Page publication permissions", () => {
    expect(
      Reflect.getMetadata(PERMISSIONS_KEY, BlogPublicationScheduleController.prototype.setSchedule)
    ).toEqual(["blog.publish", "pages.publish"]);
  });

  it.each([null, "2026-12-12T11:00:00+02:00", "2026-12-12T09:00:00.000Z"])(
    "accepts an explicit cancellation or absolute instant (%s)",
    async (scheduledAt) => {
      const body = { scheduledAt, expectedPageVersion: 7 };
      await expect(pipe.transform(body, bodyMetadata)).resolves.toMatchObject(body);
    }
  );

  it.each([
    { expectedPageVersion: 7 },
    { scheduledAt: "2026-12-12T11:00:00", expectedPageVersion: 7 },
    { scheduledAt: "2026-02-31T11:00:00Z", expectedPageVersion: 7 },
    { scheduledAt: null, expectedPageVersion: 0 },
    { scheduledAt: null, expectedPageVersion: "7" },
    { scheduledAt: null, expectedPageVersion: 7, status: "PUBLISHED" }
  ])("rejects incomplete or ambiguous scheduling input (%o)", async (body) => {
    await expect(pipe.transform(body, bodyMetadata)).rejects.toBeInstanceOf(BadRequestException);
  });
});
