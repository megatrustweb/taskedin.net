import { createHmac } from "node:crypto";

export function canonicalizeLoginIdentity(email: string): string {
  return email.trim().toLowerCase();
}

export function loginAccountKey(secret: string, email: string): string {
  return digest(secret, "account", canonicalizeLoginIdentity(email));
}

export function loginSourceKey(secret: string, source: string): string {
  return digest(secret, "source", source.trim());
}

function digest(secret: string, domain: "account" | "source", value: string): string {
  return createHmac("sha256", secret)
    .update(`taskedin:auth-login:v1:${domain}\0${value}`, "utf8")
    .digest("hex");
}
