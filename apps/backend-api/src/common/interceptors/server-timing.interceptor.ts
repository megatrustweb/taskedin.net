import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { performance } from "node:perf_hooks";
import type { Observable } from "rxjs";
import { tap } from "rxjs";

type TimingResponse = {
  getHeader(name: string): number | string | string[] | undefined;
  setHeader(name: string, value: string): void;
};

function safeExistingHeader(value: number | string | string[] | undefined) {
  const normalized = Array.isArray(value) ? value.join(", ") : String(value ?? "");
  return /[\r\n]/u.test(normalized) ? "" : normalized.trim();
}

@Injectable()
export class ServerTimingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<TimingResponse>();
    const startedAt = performance.now();
    let recorded = false;
    const recordDuration = () => {
      if (recorded) return;
      recorded = true;
      const timing = `api;dur=${Math.max(0, performance.now() - startedAt).toFixed(2)}`;
      const existing = safeExistingHeader(response.getHeader("Server-Timing"));
      response.setHeader("Server-Timing", existing ? `${existing}, ${timing}` : timing);
    };

    return next.handle().pipe(
      tap({
        complete: recordDuration,
        error: recordDuration,
        next: recordDuration
      })
    );
  }
}
