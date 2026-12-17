import { ValidationPipe } from "@nestjs/common";
import { safeValidationException } from "./safe-validation-error.js";

export function strictValidationPipe(expectedType: new () => object): ValidationPipe {
  return new ValidationPipe({
    exceptionFactory: safeValidationException,
    expectedType,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });
}
