import { BadRequestException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import {
  CaptchaVerifier,
  DisabledCaptchaVerifier,
  type CaptchaVerificationInput
} from "./captcha-verifier.js";
import { TurnstileCaptchaVerifier } from "./turnstile-captcha-verifier.js";

function credentials(config: ConfigService) {
  // Hostname, action, key lengths and timeout are validated by env.config at startup.
  const action = config.get<string>("CAPTCHA_ACTION");
  const hostname = config.get<string>("CAPTCHA_HOSTNAME");
  const secretKey = config.get<string>("CAPTCHA_SECRET_KEY");
  const siteKey = config.get<string>("CAPTCHA_SITE_KEY");
  const timeoutMs = config.get<number>("CAPTCHA_VERIFY_TIMEOUT_MS");
  if (
    config.get("CAPTCHA_PROVIDER") !== "turnstile" ||
    !action ||
    !hostname ||
    !secretKey ||
    !siteKey ||
    !timeoutMs
  )
    return null;
  return { action, hostname, secretKey, siteKey, timeoutMs };
}
export function captchaStatus(config: ConfigService) {
  return {
    captchaMandated: config.get("CAPTCHA_ENABLED") === "true",
    captchaConfigured: !!credentials(config)
  };
}
export function captchaSetting(config: ConfigService, requested?: boolean) {
  const { captchaMandated, captchaConfigured } = captchaStatus(config);
  if (requested === false && captchaMandated)
    throw new BadRequestException("Server policy requires verification.");
  if (requested && !captchaConfigured)
    throw new BadRequestException("Verification is not configured.");
  // Leave the optional preference intact while the operator forces protection.
  return captchaMandated ? undefined : requested;
}

class MissingCaptchaVerifier extends CaptchaVerifier {
  readonly publicConfig = { provider: "unavailable" } as const;
  async verify() {
    return { status: "unavailable" } as const;
  }
}

export function captchaForPolicy(
  config: ConfigService,
  readRequired: () => Promise<boolean>
): CaptchaVerifier {
  const keys = credentials(config);
  const protectedForms = keys ? new TurnstileCaptchaVerifier(keys) : new MissingCaptchaVerifier();
  if (captchaStatus(config).captchaMandated) return protectedForms;
  const disabled = new DisabledCaptchaVerifier();
  // Resolve against current database state separately for rendering and each POST.
  // A disabled startup setting never lets a stale page bypass newly enabled protection.
  const resolve = async () => ((await readRequired()) ? protectedForms : disabled);
  return {
    resolve,
    publicConfig: protectedForms.publicConfig,
    enabled: true,
    verify: async (input: CaptchaVerificationInput) => (await resolve()).verify(input)
  };
}
