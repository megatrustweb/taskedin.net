import {
  publicContentChangeSchema,
  tagsForPublicChange,
  type PublicContentChange
} from "@taskedin/shared-types-validation";
import { verifyPublicRevalidation } from "./public-revalidation-auth";

interface Dependencies {
  enabled: boolean;
  secret: string | undefined;
  revalidate: (tag: string, profile: { expire: number }) => void;
  schedule: (work: () => Promise<void>) => void;
  warm: (event: PublicContentChange) => Promise<void>;
}
const response = (status: number) =>
  new Response(null, { status, headers: { "cache-control": "no-store" } });
export function createPublicRevalidationHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (!deps.enabled) return response(404);
    if (!deps.secret || !/^[a-f0-9]{64,}$/i.test(deps.secret)) return response(503);
    if (request.method !== "POST") return response(405);
    if (Number(request.headers.get("content-length")) > 16384) return response(413);
    const reader = request.body?.getReader();
    if (!reader) return response(400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 16384) {
          await reader.cancel();
          return response(413);
        }
        chunks.push(part.value);
      }
    } catch {
      return response(400);
    }
    const body = Buffer.concat(chunks).toString("utf8");
    if (!verifyPublicRevalidation(body, request.headers, deps.secret)) return response(401);
    let event: PublicContentChange;
    try {
      event = publicContentChangeSchema.parse(JSON.parse(body));
    } catch {
      return response(400);
    }
    for (const tag of tagsForPublicChange(event)) deps.revalidate(tag, { expire: 0 });
    deps.schedule(async () => {
      try {
        await deps.warm(event);
      } catch {
        console.warn(
          JSON.stringify({ code: "PUBLIC_WARMUP_FAILED", id: event.id, scope: event.scope })
        );
      }
    });
    return response(200);
  };
}
