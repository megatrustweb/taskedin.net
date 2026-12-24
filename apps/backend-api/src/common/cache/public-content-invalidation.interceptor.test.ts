import { describe, expect, it, vi } from "vitest";
import { lastValueFrom, of, throwError } from "rxjs";
import { PublicContentInvalidationInterceptor } from "./public-content-invalidation.interceptor.js";
import type { RouteSnapshot } from "./public-content-mutation.js";
const request = {
  method: "PATCH",
  path: "/api/v1/cms/pages/35511513-b33f-43ee-96fc-f22cadfd2b16/sections/a",
  params: { id: "35511513-b33f-43ee-96fc-f22cadfd2b16" },
  body: {}
};
const context = { switchToHttp: () => ({ getRequest: () => request }) };
function setup(enabled = true) {
  const service = {
    enabled,
    snapshot: vi.fn(async (): Promise<RouteSnapshot> => ({ defaultLanguage: "ar", pages: [] })),
    deliver: vi.fn(async () => {}),
    fallback: vi.fn(async () => {})
  };
  return { service, interceptor: new PublicContentInvalidationInterceptor(service as never) };
}
describe("post-transaction public invalidation adapter", () => {
  it.each(["draft", "discard", "publish"])(
    "invalidates only published editorial saves (%s)",
    async (intent) => {
      const { interceptor, service } = setup();
      const path =
        "/api/v1/cms/pages/" +
        request.params.id +
        "/editorial" +
        (intent === "discard" ? "/discard" : "");
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ ...request, method: "POST", path, body: { intent } })
        })
      };
      await lastValueFrom(
        interceptor.intercept(ctx as never, { handle: () => of({ version: 1 }) })
      );
      expect(service.deliver).toHaveBeenCalledTimes(intent === "publish" ? 1 : 0);
    }
  );
  it("skips draft saves and metadata-only popup updates but invalidates priority changes", async () => {
    const { service, interceptor } = setup();
    const id = request.params.id;
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ ...request, path: "/api/v1/cms/popups/" + id }) })
    };
    const snapshot: RouteSnapshot = { defaultLanguage: "ar", pages: [], popup: null };
    const popup = {
      targetMode: "ALL_PAGES" as const,
      priority: 1,
      publicRevision: 5,
      targetPages: []
    };
    const active = { ...snapshot, popup };
    const next = { handle: () => of({ id }) };
    service.snapshot
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValueOnce(active)
      .mockResolvedValueOnce(active)
      .mockResolvedValueOnce(active)
      .mockResolvedValueOnce({ ...snapshot, popup: { ...popup, priority: 2 } });
    await lastValueFrom(interceptor.intercept(ctx as never, next));
    await lastValueFrom(interceptor.intercept(ctx as never, next));
    expect(service.deliver).not.toHaveBeenCalled();
    await lastValueFrom(interceptor.intercept(ctx as never, next));
    expect(service.snapshot).toHaveBeenCalledWith(id);
    expect(service.deliver).toHaveBeenCalledTimes(1);
  });
  it("delivers after the complete handler/audit and preserves the result", async () => {
    const { service, interceptor } = setup();
    const order: string[] = [];
    service.deliver.mockImplementation(async () => {
      order.push("delivery");
    });
    const result = await lastValueFrom(
      interceptor.intercept(context as never, {
        handle: () => {
          order.push("domain+audit");
          return of({ version: 2 });
        }
      })
    );
    expect(result).toEqual({ version: 2 });
    expect(order).toEqual(["domain+audit", "delivery"]);
  });
  it("never delivers on validation/transaction/audit failure", async () => {
    const { service, interceptor } = setup();
    await expect(
      lastValueFrom(
        interceptor.intercept(context as never, {
          handle: () => throwError(() => new Error("conflict"))
        })
      )
    ).rejects.toThrow("conflict");
    expect(service.deliver).not.toHaveBeenCalled();
    expect(service.fallback).not.toHaveBeenCalled();
  });
  it("does no snapshot work while disabled", async () => {
    const { service, interceptor } = setup(false);
    await lastValueFrom(interceptor.intercept(context as never, { handle: () => of("ok") }));
    expect(service.snapshot).not.toHaveBeenCalled();
  });
  it("falls back explicitly after snapshot failure and preserves committed success", async () => {
    const { service, interceptor } = setup();
    service.snapshot.mockRejectedValue(new Error("database snapshot failure"));
    expect(
      await lastValueFrom(
        interceptor.intercept(context as never, { handle: () => of("committed") })
      )
    ).toBe("committed");
    expect(service.fallback).toHaveBeenCalledWith("pages");
  });
});
