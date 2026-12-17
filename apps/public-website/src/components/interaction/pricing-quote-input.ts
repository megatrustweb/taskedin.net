import { parsePublicPricingQuote } from "@taskedin/shared-types-validation/public-form-runtime";

export function publicRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Insecure LAN origins expose getRandomValues but not randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return Array.from(
    bytes,
    (byte, index) => ([4, 6, 8, 10].includes(index) ? "-" : "") + byte.toString(16).padStart(2, "0")
  ).join("");
}

export function createQuoteSubmission(generateKey: () => string = publicRequestId) {
  let last: { signature: string; key: string } | undefined;
  return {
    parse(form: FormData, pricingPlanId: string, captchaToken: string) {
      const fields = {
        fullName: form.get("fullName"),
        companyName: form.get("companyName"),
        email: form.get("email"),
        phone: form.get("phone"),
        country: form.get("country"),
        teamSize: Number(form.get("teamSize")),
        message: form.get("message") || undefined,
        pricingPlanId,
        pricingModuleIds: form.getAll("pricingModuleIds")
      };
      // Keep the signature in memory for this form only. CAPTCHA tokens rotate on retries.
      const signature = JSON.stringify(fields);
      if (last?.signature !== signature) last = { signature, key: generateKey() };
      return parsePublicPricingQuote({
        ...fields,
        idempotencyKey: last.key,
        ...(captchaToken ? { captchaToken } : {})
      });
    },
    clear() {
      last = undefined;
    }
  };
}
