import { OdooLogsManager } from "../../../../components/admin/odoo-manager";

// Lock the delivery log to failed attempts so authorized staff can retry them.
export default function OdooFailedQueuePage() {
  return <OdooLogsManager failedOnly />;
}
