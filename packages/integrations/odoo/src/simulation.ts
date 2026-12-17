import { createHash } from "node:crypto";
import type { OdooSyncService } from "./contract.ts";
import { createOdooService } from "./service.ts";
import { createPath, refreshPath, type OdooTransport, type OdooTokenStore } from "./transport.ts";

export type OdooSimulationStep = "expired" | "rejected" | "rate-limited" | "lost-reply" | "success";

// A process-local test double. A deployed implementation requires a protected distributed store.
export function createSimulationTokenStore(): OdooTokenStore {
  let pair = { accessToken: "simulation-access-1", refreshToken: "simulation-refresh-1" };
  let version = 1;
  let rotation: Promise<void> | undefined;
  let suspended = false;
  return {
    async read(signal) {
      signal.throwIfAborted();
      if (suspended) throw new Error("Simulation identity suspended");
      return { version: String(version), accessToken: pair.accessToken };
    },
    async rotateIfCurrent(expected, renew, signal) {
      signal.throwIfAborted();
      if (suspended) throw new Error("Simulation identity suspended");
      if (String(version) !== expected) return;
      if (!rotation) {
        rotation = renew(pair.refreshToken)
          .then((updated) => {
            signal.throwIfAborted();
            pair = updated;
            version++;
          })
          .catch(() => {
            suspended = true;
            throw new Error("Simulation renewal failed");
          })
          .finally(() => {
            rotation = undefined;
          });
      }
      await rotation;
    }
  };
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

const origin = "https://odoo-simulation.invalid";
const database = "simulation";

export function createSimulatedOdooService(
  steps: readonly OdooSimulationStep[] = []
): OdooSyncService {
  const script = [...steps];
  const fingerprints = new Map<string, string>();
  let generation = 1;
  const transport: OdooTransport = async (request, { localKey }) => {
    if (request.method !== "POST" || request.headers.get("X-Odoo-Database") !== database) {
      return new Response(null, { status: 422 });
    }
    if (request.url === origin + refreshPath) {
      const parameters = await request.json();
      if (
        request.headers.has("Authorization") ||
        parameters.database !== database ||
        parameters.refresh_token !== "simulation-refresh-" + generation
      ) {
        return new Response(null, { status: 401 });
      }
      generation++;
      return Response.json({
        token: "simulation-access-" + generation,
        refresh_token: "simulation-refresh-" + generation
      });
    }
    if (request.url !== origin + createPath || !localKey)
      return new Response(null, { status: 404 });
    const step = script.shift();
    if (
      step === "expired" ||
      request.headers.get("Authorization") !== "Bearer simulation-access-" + generation
    ) {
      return new Response(null, { status: 401 });
    }
    if (step === "rate-limited")
      return new Response(null, { status: 429, headers: { "Retry-After": "30" } });
    if (step === "rejected") return new Response(null, { status: 422 });
    const key = digest(localKey);
    const fingerprint = digest(await request.text());
    if (fingerprints.has(key) && fingerprints.get(key) !== fingerprint)
      return new Response(null, { status: 409 });
    if (fingerprints.size >= 1000 && !fingerprints.has(key)) {
      const oldest = fingerprints.keys().next().value;
      if (oldest) fingerprints.delete(oldest);
    }
    fingerprints.set(key, fingerprint);
    if (step === "lost-reply") throw new Error("Simulated lost response");
    const id = Number.parseInt(key.slice(0, 12), 16) + 1;
    return Response.json({ data: { id } }, { status: 201 });
  };
  const client = createOdooService({
    trustedOrigin: origin,
    database,
    transport,
    tokens: createSimulationTokenStore()
  });
  return {
    async syncServiceRequest(payload) {
      const result = await client.syncServiceRequest(payload);
      return result.externalRecordId
        ? { ...result, externalRecordId: "SIM-" + result.externalRecordId }
        : result;
    }
  };
}
