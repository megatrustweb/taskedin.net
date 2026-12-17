import { RequestDetailManager } from "../../../../../components/admin/forms-manager";

// Resolve the submission ID on the server before loading the request detail workspace.
export default async function RequestDetailPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <RequestDetailManager requestId={id} />;
}
