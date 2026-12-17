export type PublicCaptchaConfig =
  | { provider: "unavailable" }
  | {
      action: string;
      provider: "turnstile";
      siteKey: string;
    };

export type CaptchaVerificationResult =
  | { status: "verified" }
  | { status: "rejected" }
  | { status: "unavailable" };

export type CaptchaVerificationInput = {
  remoteIp?: string;
  token: string;
};

export abstract class CaptchaVerifier {
  resolve?(): Promise<CaptchaVerifier>;
  abstract readonly publicConfig: PublicCaptchaConfig | null;

  get enabled(): boolean {
    return this.publicConfig !== null;
  }

  abstract verify(input: CaptchaVerificationInput): Promise<CaptchaVerificationResult>;
}

export class DisabledCaptchaVerifier extends CaptchaVerifier {
  readonly publicConfig = null;

  async verify(): Promise<CaptchaVerificationResult> {
    return { status: "verified" };
  }
}
