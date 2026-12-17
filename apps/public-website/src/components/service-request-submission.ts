import type {
  PublicPricingQuoteInput,
  PublicServiceRequestInput
} from "@taskedin/shared-types-validation";

export type ServiceRequestSubmissionMode = "live" | "preview";

// A fresh CAPTCHA proof for an unchanged draft is still the same visitor intent.
export function createContactIntent(generateKey: () => string) {
  let previous: { signature: string; key: string } | undefined;
  return {
    prepare(input: PublicServiceRequestInput) {
      const signature = JSON.stringify({
        ...input,
        captchaToken: undefined,
        idempotencyKey: undefined
      });
      if (!previous || signature !== previous.signature)
        previous = { signature, key: generateKey() };
      return { ...input, idempotencyKey: previous.key };
    },
    clear() {
      previous = undefined;
    }
  };
}

interface ServiceRequestSubmissionEffects<Input, Receipt> {
  submit: (payload: Input) => Promise<Receipt>;
  track: (name: string, params?: Record<string, string | number | boolean>) => void;
}

export async function runServiceRequestSubmission<
  Input extends PublicServiceRequestInput | PublicPricingQuoteInput,
  Receipt
>(
  mode: ServiceRequestSubmissionMode,
  payload: Input,
  effects: ServiceRequestSubmissionEffects<Input, Receipt>
): Promise<Receipt | undefined> {
  if (mode === "preview") return;

  try {
    const receipt = await effects.submit(payload);
    effects.track("service_request_submit_success", { requestTypeSelected: true });
    return receipt;
  } catch (error) {
    effects.track("service_request_submit_failure");
    throw error;
  }
}
