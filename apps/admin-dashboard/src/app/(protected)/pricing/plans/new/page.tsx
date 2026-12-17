import { PricingEditorPage } from "../../../../../features/pricing/pricing-editor-page";
// Start a plan with the available modules and request types loaded by the editor.
export default function NewPricingPage() {
  return <PricingEditorPage kind="plans" />;
}
