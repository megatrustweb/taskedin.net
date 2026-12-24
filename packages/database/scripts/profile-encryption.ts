import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

type Profile = "smtp" | "odoo";

export function profileKeyReady() {
  return /^[0-9a-f]{64}$/i.test(process.env.INTEGRATION_ENCRYPTION_KEY ?? "");
}
function key() {
  if (!profileKeyReady()) throw new Error("PROFILE_KEY_UNAVAILABLE");
  return Buffer.from(process.env.INTEGRATION_ENCRYPTION_KEY!, "hex");
}

function context(profile: Profile, version: number) {
  const scope = process.env.APP_ENV === "local" ? "development" : process.env.APP_ENV;
  return Buffer.from(JSON.stringify(["taskedin:v1", scope, profile, version]));
}
export function sealProfile(profile: Profile, version: number, data: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(context(profile, version));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}

export function openProfile(profile: Profile, version: number, sealed: string): unknown {
  try {
    const bytes = Buffer.from(sealed, "base64url");
    const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12), {
      authTagLength: 16
    });
    cipher.setAAD(context(profile, version));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8")
    );
  } catch {
    throw new Error("PROFILE_UNAVAILABLE");
  }
}
