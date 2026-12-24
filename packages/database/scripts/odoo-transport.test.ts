import { EventEmitter } from "node:events";
import { afterEach, describe, it, expect, vi } from "vitest";
import { odooTransport } from "./odoo-transport.ts";

const { request, resolve4, resolve6 } = vi.hoisted(() => ({
  request: vi.fn(),
  resolve4: vi.fn(),
  resolve6: vi.fn()
}));
vi.mock("node:https", () => ({ request }));
vi.mock("node:dns/promises", () => ({
  Resolver: class {
    resolve4 = resolve4;
    resolve6 = resolve6;
  }
}));

const origin = "https://crm.example.invalid";
const fetchPinned = odooTransport({ origin, database: "qa", adminOrigin: true });
const url = origin + "/mega/v1/auth/me";
afterEach(() => vi.resetAllMocks());
describe("Admin-defined Odoo transport", () => {
  it.each([
    "127.0.0.1",
    "169.254.169.254",
    "192.168.0.5",
    "10.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::12",
    "fe80::1",
    "2001:db8::1"
  ])("rejects mixed DNS with %s", async (address) => {
    resolve4.mockResolvedValue(["8.8.8.8"]);
    resolve6.mockResolvedValue([address]);
    await expect(fetchPinned(url, { redirect: "error" })).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it("checks the fixed destination, protocol and redirect policy before DNS", async () => {
    await expect(fetchPinned(url)).rejects.toThrow();
    for (const value of ["https://another.example.invalid/mega/v1/auth/me", origin + "/admin"])
      await expect(fetchPinned(value, { redirect: "error" })).rejects.toThrow();
    expect(resolve4).not.toHaveBeenCalled();
  });
  it.each([200, 302])(
    "pins an IP, checks TLS against the name and blocks redirects for %i",
    async (statusCode) => {
      resolve4.mockResolvedValue(["8.8.8.8"]);
      resolve6.mockResolvedValue([]);
      request.mockImplementation((_options, cb) => {
        const client = Object.assign(new EventEmitter(), {
          end() {
            const res = Object.assign(new EventEmitter(), {
              statusCode,
              complete: true,
              headers: { "content-type": "application/json" }
            });
            cb(res);
            res.emit("data", Buffer.from("{}"));
            res.emit("end");
          }
        });
        return client;
      });
      const result = fetchPinned(url, {
        redirect: "error",
        headers: { cookie: "discard", authorization: "Bearer fixture" }
      });
      if (statusCode === 200) expect(await (await result).json()).toEqual({});
      else await expect(result).rejects.toThrow();
      expect(request).toHaveBeenCalledOnce();
      expect(request.mock.calls[0]![0]).toMatchObject({
        hostname: "8.8.8.8",
        port: 443,
        servername: "crm.example.invalid",
        rejectUnauthorized: true,
        agent: false,
        headers: { host: "crm.example.invalid", authorization: "Bearer fixture" }
      });
      expect(request.mock.calls[0]![0].headers).not.toHaveProperty("cookie");
    }
  );
});
