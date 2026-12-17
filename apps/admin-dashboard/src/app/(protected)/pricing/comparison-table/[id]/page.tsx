import { PricingEditorPage } from "../../../../../features/pricing/pricing-editor-page";
// The route ID selects one comparison row. Each plan supplies a column in its editor.
export default async function EditPricingPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <PricingEditorPage key={id} kind="comparison" id={id} />;
}
