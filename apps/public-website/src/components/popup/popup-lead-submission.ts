import type { PopupLeadReceipt, PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";

export type PopupLeadSubmissionCommand =
  | { mode: "preview" }
  | { mode: "live"; input: PopupLeadSubmissionInput };

export function createPopupLeadIdempotencyKeyStore(generate: () => string) {
  let value: string | null = null;
  return {
    current() {
      value ??= generate();
      return value;
    },
    markSucceeded() {
      value = null;
    }
  };
}

export async function runPopupLeadSubmission(
  command: PopupLeadSubmissionCommand,
  submit: (input: PopupLeadSubmissionInput) => Promise<PopupLeadReceipt>
): Promise<PopupLeadReceipt | null> {
  if (command.mode === "preview") return null;
  return submit(command.input);
}
