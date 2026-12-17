import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";
import { ListAuditQueryDto } from "./audit.dto.js";

describe("audit query DTO", () => {
  it("bounds pagination and validates dates", async () => {
    expect(
      await validate(
        plainToInstance(ListAuditQueryDto, {
          page: "1",
          pageSize: "50",
          from: "2026-10-01T00:00:00.000Z"
        })
      )
    ).toEqual([]);
    expect(
      await validate(
        plainToInstance(ListAuditQueryDto, { page: 1, pageSize: 101, from: "not-a-date" })
      )
    ).not.toHaveLength(0);
  });
});
