import { z } from "zod";
import {
  CaptchaVerifier,
  type CaptchaVerificationInput,
  type CaptchaVerificationResult,
  type PublicCaptchaConfig
} from "./captcha-verifier.js";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const turnstileResponseSchema = z
  .object({
    action: z.string().optional(),
    hostname: z.string().optional(),
    success: z.boolean()
  })
  .passthrough();

export type TurnstileCaptchaVerifierConfig = {
  action: string;
  hostname: string;
  secretKey: string;
  siteKey: string;
  timeoutMs: number;
};

type CaptchaFetch = (input: string, init: RequestInit) => Promise<Response>;

export class TurnstileCaptchaVerifier extends CaptchaVerifier {
  readonly publicConfig: PublicCaptchaConfig;

  constructor(
    private readonly config: TurnstileCaptchaVerifierConfig,
    private readonly providerFetch: CaptchaFetch = fetch
  ) {
    super();
    this.publicConfig = {
      action: config.action,
      provider: "turnstile",
      siteKey: config.siteKey
    };
  }

  async verify(input: CaptchaVerificationInput): Promise<CaptchaVerificationResult> {
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), this.config.timeoutMs);
    timeout.unref?.();

    try {
      const body = new URLSearchParams({
        response: input.token,
        secret: this.config.secretKey
      });
      if (input.remoteIp) body.set("remoteip", input.remoteIp);

      const response = await this.providerFetch(TURNSTILE_VERIFY_URL, {
        body,
        headers: { "content-type": "application/x-www-form-urlencoded" },
        method: "POST",
        signal: abortController.signal
      });
      if (!response.ok) return { status: "unavailable" };

      const parsed = turnstileResponseSchema.safeParse(await response.json());
      if (!parsed.success) return { status: "unavailable" };
      if (!parsed.data.success) return { status: "rejected" };
      if (parsed.data.action !== this.config.action) return { status: "rejected" };
      if (parsed.data.hostname?.toLowerCase() !== this.config.hostname.toLowerCase()) {
        return { status: "rejected" };
      }
      return { status: "verified" };
    } catch {
      return { status: "unavailable" };
    } finally {
      clearTimeout(timeout);
    }
  }
}
