import type { PopupLeadReceipt, PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";

export type PopupLeadSubmissionCommand =
  | { mode: "preview" }
  | { mode: "live"; input: PopupLeadSubmissionInput };

export function createPopupLeadIdempotencyKeyStore(generate: () => string) {
  let last: { signature: string; key: string } | undefined;
  return {
    current(fields: Omit<PopupLeadSubmissionInput, "idempotencyKey">) {
      const signature = JSON.stringify(fields);
      if (last?.signature !== signature) last = { signature, key: generate() };
      return last.key;
    },
    markSucceeded() {
      last = undefined;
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
