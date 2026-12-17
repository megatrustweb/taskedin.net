import type {
  PopupLeadReceipt,
  PopupLeadSubmissionInput,
  PublicPricingQuoteInput,
  PublicServiceRequestInput
} from "@taskedin/shared-types-validation";
import { parsePopupLeadReceipt } from "@taskedin/shared-types-validation/public-form-runtime";

import { invalidPublicApiResponse, publicRequest } from "./public-api-request";

export type ServiceRequestInput = PublicServiceRequestInput;
const serviceRequestPath = "/public/forms/service-request";

export async function submitServiceRequest(input: ServiceRequestInput) {
  const receipt = await publicRequest<{ id: string; status: string; odooSyncStatus: string }>(
    serviceRequestPath,
    {
      body: JSON.stringify(input),
      method: "POST",
      signal: AbortSignal.timeout(20000)
    }
  );
  if (!receipt || typeof receipt.id !== "string" || !receipt.id.trim() || receipt.id.length > 128)
    throw invalidPublicApiResponse(serviceRequestPath);
  return receipt;
}

export async function submitPricingQuote(input: PublicPricingQuoteInput) {
  const receipt = await publicRequest<unknown>(serviceRequestPath, {
    body: JSON.stringify(input),
    method: "POST",
    signal: AbortSignal.timeout(20000)
  });
  if (
    !receipt ||
    typeof receipt !== "object" ||
    !("id" in receipt) ||
    typeof receipt.id !== "string" ||
    !receipt.id.trim() ||
    receipt.id.length > 128
  ) {
    throw invalidPublicApiResponse(serviceRequestPath);
  }
  return { id: receipt.id };
}

export async function submitPopupLead(input: PopupLeadSubmissionInput): Promise<PopupLeadReceipt> {
  const path = "/public/popup-leads";
  const response = await publicRequest<unknown>(path, {
    body: JSON.stringify(input),
    method: "POST"
  });
  const parsed = parsePopupLeadReceipt(response);
  if (!parsed) throw invalidPublicApiResponse(path);
  return parsed;
}
