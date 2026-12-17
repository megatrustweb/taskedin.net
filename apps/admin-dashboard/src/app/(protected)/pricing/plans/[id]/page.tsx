import { PricingEditorPage } from "../../../../../features/pricing/pricing-editor-page";
// Load a plan by ID and keep its draft separate from the next plan opened here.
export default async function EditPricingPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <PricingEditorPage key={id} kind="plans" id={id} />;
}
