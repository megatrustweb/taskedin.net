import { PricingList } from "../../../../features/pricing/pricing-list";
export default async function PricingModulesPage({
  searchParams
}: Readonly<{ searchParams: Promise<{ edit?: string | string[] }> }>) {
  const { edit } = await searchParams;
  const editId = typeof edit === "string" ? edit : undefined;
  return <PricingList kind="modules" initialEditId={editId} key={editId} />;
}
