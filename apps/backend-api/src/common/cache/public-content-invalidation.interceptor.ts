import {
  Inject,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor
} from "@nestjs/common";
import { defer, concatMap, type Observable } from "rxjs";
import { PublicContentInvalidationService } from "./public-content-invalidation.service.js";
import { classifyPublicMutation, mapPublicMutation } from "./public-content-mutation.js";

@Injectable()
export class PublicContentInvalidationInterceptor implements NestInterceptor {
  constructor(
    @Inject(PublicContentInvalidationService)
    private readonly invalidation: PublicContentInvalidationService
  ) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{
      method: string;
      path: string;
      params: Record<string, unknown>;
      body: Record<string, unknown>;
    }>();
    // Private working copies do not change any public route or collection.
    if (
      request.method === "POST" &&
      /\/cms\/pages\/[^/]+\/editorial(?:\/discard)?\/?$/.test(request.path) &&
      (request.body?.intent === "draft" || /\/discard\/?$/.test(request.path))
    )
      return next.handle();
    const scope = classifyPublicMutation(request.method, request.path);
    if (!this.invalidation.enabled || !scope) return next.handle();
    // Guards already succeeded. Pipes/domain transaction/audit must finish before delivery.
    const popupId =
      scope.scope === "popups" && typeof request.params.id === "string"
        ? request.params.id
        : undefined;
    return defer(() => this.invalidation.snapshot(popupId).catch(() => null)).pipe(
      concatMap((before) =>
        next.handle().pipe(
          concatMap(async (result) => {
            try {
              if (!before) throw new Error("SNAPSHOT_UNAVAILABLE");
              const after = await this.invalidation.snapshot(popupId);
              if (
                popupId &&
                before.popup !== undefined &&
                after.popup !== undefined &&
                before.popup?.publicRevision === after.popup?.publicRevision &&
                before.popup?.priority === after.popup?.priority
              )
                return result;
              await this.invalidation.deliver(
                mapPublicMutation(scope, before, after, request.params, request.body, result)
              );
            } catch {
              await this.invalidation.fallback(scope.scope);
            }
            return result;
          })
        )
      )
    );
  }
}
