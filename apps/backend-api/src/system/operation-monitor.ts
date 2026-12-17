import { randomUUID } from "node:crypto";
import { Inject, Injectable, type NestMiddleware } from "@nestjs/common";
import type { Request, Response, NextFunction } from "express";
import { PrismaService } from "../database/prisma.service.js";

export function operationEvent(route: unknown, method: string, status: number, elapsedMs: number) {
  // Never store the URL, parameter values, request data, exceptions or identities.
  const path =
    typeof route === "string" && /^\/[a-zA-Z0-9/._:-]{1,160}$/.test(route)
      ? route.replace(/^\/api\/v1\//, "/")
      : "/unmatched";
  const service = path.split("/")[1] || "api";
  const severity =
    status >= 500 ? "ERROR" : status >= 400 || elapsedMs >= 2000 ? "WARNING" : "INFO";
  if (severity === "INFO" && (method === "GET" || method === "HEAD" || method === "OPTIONS"))
    return null;
  return {
    severity,
    status,
    service,
    elapsedMs,
    operation: [
      /^(GET|PUT|PATCH|POST|DELETE|HEAD|OPTIONS)$/.test(method) ? method : "OTHER",
      path
    ].join(" ")
  };
}

@Injectable()
export class OperationMonitor implements NestMiddleware {
  private pending = 0;
  private nextRetentionCheck = 0;
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  use(request: Request, response: Response, next: NextFunction) {
    const id = randomUUID(),
      start = performance.now();
    response.setHeader("X-Request-Id", id);
    response.once("finish", () => {
      const event = operationEvent(
        request.route?.path,
        request.method,
        response.statusCode,
        Math.round(performance.now() - start)
      );
      if (!event || this.pending >= 12) return;
      this.pending++;
      void this.db.systemOperation
        .create({ data: { id, ...event } })
        .then(async () => {
          if (Date.now() < this.nextRetentionCheck) return;
          this.nextRetentionCheck = Date.now() + 3600000;
          await this.db.systemOperation.deleteMany({
            where: { createdAt: { lt: new Date(Date.now() - 30 * 86400000) } }
          });
        })
        .catch(() => {
          /* Logging failures must not break request handling. */
        })
        .finally(() => {
          this.pending--;
        });
    });
    next();
  }
}
