"use client";

import dynamic from "next/dynamic";

// Keep the literal import visible to Next so it can preload this route's controls
// with the server response. The quote form remains a separate on-demand import.
export const PricingBillingCardsIsland = dynamic(() =>
  import("./pricing-billing-cards.client").then((module) => module.PricingBillingCards)
);
