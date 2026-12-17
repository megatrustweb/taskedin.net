import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyPublicRevalidation(
  body: string,
  headers: Headers,
  secret: string,
  now = Date.now()
): boolean {
  const timestamp = headers.get("x-taskedin-revalidate-time") ?? "";
  const signature = headers.get("x-taskedin-revalidate-signature") ?? "";
  if (
    !/^\d{13}$/.test(timestamp) ||
    Math.abs(now - Number(timestamp)) > 60000 ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return false;
  const expected = createHmac("sha256", secret)
    .update(timestamp + "." + body)
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
