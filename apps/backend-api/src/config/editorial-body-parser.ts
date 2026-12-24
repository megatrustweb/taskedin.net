import type { IncomingMessage } from "node:http";
import type { NestExpressApplication } from "@nestjs/platform-express";

// The editor sends multiple structured sections in one atomic save. Keep the
// ordinary JSON parser for every other route, including public preview reads.
export const editorialSnapshotBytes = 1024 * 1024;

export function registerEditorialParser(app: NestExpressApplication, apiPrefix: string) {
  const prefix = "/" + apiPrefix + "/cms/";
  app.useBodyParser("json", {
    limit: editorialSnapshotBytes,
    type: (request: IncomingMessage) => {
      if (request.method !== "POST" || !request.url?.startsWith(prefix)) return false;
      const mediaType = request.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase();
      if (mediaType !== "application/json") return false;
      const route = request.url.slice(prefix.length).split("?", 1)[0] ?? "";
      return /^(?:pages\/[\da-f-]{36}\/(?:editorial|private-preview)|templates\/[\da-f-]{36}\/editorial)\/?$/i.test(
        route
      );
    }
  });
  app.useBodyParser("json");
}
