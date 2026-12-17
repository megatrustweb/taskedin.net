import type { CallHandler, ExecutionContext } from "@nestjs/common";
import { firstValueFrom, of, throwError } from "rxjs";
import { describe, expect, it } from "vitest";
import { ServerTimingInterceptor } from "./server-timing.interceptor.js";

function responseFixture(existing?: string) {
  const headers = new Map<string, string>();
  if (existing) headers.set("server-timing", existing);
  return {
    getHeader(name: string) {
      return headers.get(name.toLowerCase());
    },
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
    }
  };
}

function contextFor(response: ReturnType<typeof responseFixture>) {
  return {
    switchToHttp: () => ({ getResponse: () => response })
  } as unknown as ExecutionContext;
}

describe("ServerTimingInterceptor", () => {
  it("appends a numeric API duration after a successful request", async () => {
    const response = responseFixture('cache;desc="hit";dur=1');
    const interceptor = new ServerTimingInterceptor();
    const next = { handle: () => of({ ok: true }) } as CallHandler;

    await firstValueFrom(interceptor.intercept(contextFor(response), next));

    expect(response.getHeader("server-timing")).toMatch(
      /^cache;desc="hit";dur=1, api;dur=\d+(?:\.\d+)?$/
    );
  });

  it("appends a numeric API duration without swallowing request errors", async () => {
    const response = responseFixture("db;dur=2");
    const interceptor = new ServerTimingInterceptor();
    const requestError = new Error("request failed");
    const next = { handle: () => throwError(() => requestError) } as CallHandler;

    await expect(firstValueFrom(interceptor.intercept(contextFor(response), next))).rejects.toBe(
      requestError
    );
    expect(response.getHeader("server-timing")).toMatch(/^db;dur=2, api;dur=\d+(?:\.\d+)?$/);
  });
});
