import type { SystemEmailLog } from "@taskedin/database/client";
import { events, accountEvent, type NotificationEvent } from "./mail-templates.js";

export function retryableMessage(
  row: SystemEmailLog
): row is SystemEmailLog & { recipientStaffId: string; event: NotificationEvent } {
  return (
    row.status === "FAILED" &&
    row.reason === "SMTP_REJECTED" &&
    row.attempt < 3 &&
    !row.retriedAt &&
    Boolean(row.recipientStaffId) &&
    events.some((key) => key === row.event) &&
    !accountEvent(row.event)
  );
}

export function rejectedByServer(error: unknown) {
  const code = (error as { responseCode?: unknown } | null)?.responseCode;
  return typeof code === "number" && Number.isInteger(code) && code >= 400 && code < 600;
}
