import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { Catch, HttpException, HttpStatus } from "@nestjs/common";
import type { Response } from "express";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body =
      exception instanceof HttpException
        ? httpExceptionBody(exception)
        : {
            message: "An unexpected error occurred. Please contact support if the issue persists."
          };

    const retryAfterSeconds = readRetryAfterSeconds(status, body);
    if (retryAfterSeconds !== null) {
      response.setHeader("Retry-After", String(retryAfterSeconds));
    }

    response.status(status).json({
      ...body,
      statusCode: status,
      timestamp: new Date().toISOString()
    });
  }
}

function readRetryAfterSeconds(status: number, body: Record<string, unknown>): number | null {
  const value = body.retryAfterSeconds;
  return status === HttpStatus.TOO_MANY_REQUESTS &&
    Number.isSafeInteger(value) &&
    typeof value === "number" &&
    value >= 1 &&
    value <= 86_400
    ? value
    : null;
}

function httpExceptionBody(exception: HttpException): Record<string, unknown> {
  const response = exception.getResponse();
  if (typeof response === "string") return { message: response };
  if (response && typeof response === "object" && !Array.isArray(response)) {
    return response as Record<string, unknown>;
  }
  return { message: exception.message };
}
