export const quoteStages = [
  "NEW",
  "IN_REVIEW",
  "CONTACTED",
  "QUOTATION_SENT",
  "WON",
  "LOST"
] as const;
export type QuoteStage = (typeof quoteStages)[number];

export const quoteTransitions: Record<QuoteStage, readonly QuoteStage[]> = {
  NEW: ["IN_REVIEW", "CONTACTED", "LOST"],
  IN_REVIEW: ["CONTACTED", "QUOTATION_SENT", "LOST"],
  CONTACTED: ["IN_REVIEW", "QUOTATION_SENT", "LOST"],
  QUOTATION_SENT: ["CONTACTED", "WON", "LOST"],
  WON: ["IN_REVIEW"],
  LOST: ["IN_REVIEW"]
};
