import { PricingEditorPage } from "../../../../../features/pricing/pricing-editor-page";
// Key the editor by module ID so switching modules discards the previous form state.
export default async function EditPricingPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <PricingEditorPage key={id} kind="modules" id={id} />;
}
