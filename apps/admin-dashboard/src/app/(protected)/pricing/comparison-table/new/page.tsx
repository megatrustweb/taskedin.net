import { PricingEditorPage } from "../../../../../features/pricing/pricing-editor-page";
// Build a new comparison row against the plans loaded by the pricing editor.
export default function NewPricingPage() {
  return <PricingEditorPage kind="comparison" />;
}
