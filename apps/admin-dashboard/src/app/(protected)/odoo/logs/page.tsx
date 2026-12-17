import { OdooLogsManager } from "../../../../components/admin/odoo-manager";

// Include every delivery status here. The failed queue applies its own fixed filter.
export default function OdooLogsPage() {
  return <OdooLogsManager />;
}
