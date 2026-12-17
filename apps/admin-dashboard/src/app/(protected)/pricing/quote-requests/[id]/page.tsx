import { QuoteDetail } from "../../../../../features/pricing-quotes/quote-detail";

// Review a quote and the status transitions allowed from its current stage.
export default async function QuoteRequestPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <QuoteDetail id={id} />;
}
