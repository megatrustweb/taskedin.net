import { notFound } from "next/navigation";
import { GeneralPage } from "../../../../features/general/general-page";
import { generalTab } from "../../../../features/general/general-tabs";

// Unknown tabs return 404. GeneralPage checks the staff member's access to known tabs.
export default async function Page({ params }: Readonly<{ params: Promise<{ tab: string }> }>) {
  const tab = generalTab((await params).tab);
  if (!tab) notFound();
  return <GeneralPage tab={tab} />;
}
