import { PopupLeadDetailPage } from "../../../../../features/popup-leads/popup-lead-detail-page";

// This deep link identifies a submitted lead independently of its popup campaign.
export default async function PopupLeadDetailRoute({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <PopupLeadDetailPage leadId={id} />;
}
