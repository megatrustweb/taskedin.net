import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual
} from "node:crypto";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buffer: Buffer) {
  let bits = 0,
    value = 0,
    result = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += alphabet[(value >>> bits) & 31];
    }
  }
  if (bits > 0) result += alphabet[(value << (5 - bits)) & 31];
  return result;
}

function key(secret: string, staffId: string, purpose: string) {
  return Buffer.from(hkdfSync("sha256", secret, staffId, "taskedin:mfa:v1:" + purpose, 32));
}

export function seal(seed: Buffer, secret: string, staffId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret, staffId, "seed"), iv);
  cipher.setAAD(Buffer.from(staffId));
  const encrypted = Buffer.concat([cipher.update(seed), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function unseal(ciphertext: string, secret: string, staffId: string) {
  const raw = Buffer.from(ciphertext, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", key(secret, staffId, "seed"), raw.subarray(0, 12));
  cipher.setAAD(Buffer.from(staffId));
  cipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([cipher.update(raw.subarray(28)), cipher.final()]);
}

// RFC 4226 dynamic truncation with the RFC 6238 30-second time step.
export function totp(seed: Buffer, counter: number) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", seed).update(message).digest();
  const offset = digest[19]! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}

export function matchCounter(seed: Buffer, code: string, previous: number, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const counter = Math.floor(now / 30000);
  for (const step of [counter, counter - 1, counter + 1]) {
    if (step > previous && timingSafeEqual(Buffer.from(totp(seed, step)), Buffer.from(code)))
      return step;
  }
  return null;
}

export function recoveryHash(secret: string, staffId: string, code: string) {
  return createHmac("sha256", key(secret, staffId, "recovery"))
    .update(code.toLowerCase())
    .digest("hex");
}
