import { RequestsExportPage } from "../../../../components/admin/forms-manager";

// CSV exports require both forms.read and forms.export, even on a direct visit.
export default function FormsExportPage() {
  return <RequestsExportPage />;
}
