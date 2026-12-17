import { createHmac, randomBytes } from "node:crypto";

const tokenDigestVersion = "v1";

export function createPasswordResetToken(secret: string): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: digestPasswordResetToken(token, secret) };
}

export function digestPasswordResetToken(token: string, secret: string): string {
  if (secret.length < 32) {
    throw new Error("PASSWORD_RESET_TOKEN_SECRET must contain at least 32 characters.");
  }
  const digest = createHmac("sha256", secret).update(token, "utf8").digest("hex");
  return `${tokenDigestVersion}:${digest}`;
}
