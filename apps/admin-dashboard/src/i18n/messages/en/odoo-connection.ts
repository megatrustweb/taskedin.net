export const enConnectionMessages = {
  "connection.fresh":
    "Enter fresh credentials for this destination. Existing secrets cannot be transferred.",
  "connection.select": "Select an approved server",
  "connection.custom": "Approve a new HTTPS server",
  "connection.newOrigin": "New server URL",
  "connection.format":
    "Enter https:// followed by a public domain only. Omit the final slash, path, port and credentials.",
  "connection.approve":
    "I verified this server belongs to our Odoo environment and approve sending credentials and requests to it.",
  "connection.pausedHint":
    "Save your routing and field changes before testing or activating delivery.",
  "connection.routesHint": "Save at least one request type before activating delivery.",
  "connection.trial": "Create and verify a test lead",
  "connection.trialHint":
    "This creates one real CRM lead with sample data and checks its reference in Odoo. Customer delivery stays paused.",
  "connection.trialBlocked":
    "Pause delivery, enable live access on the server and run a successful connection check before testing.",
  "connection.trialAccept": "I approve creating this test record in the connected Odoo database.",
  "connection.trialUnknown":
    "The result is uncertain. Check the log first. Resubmitting in this tab uses the same request reference.",
  "connection.trialUnavailable":
    "Use a secure browser connection to create a unique test reference.",
  "connection.unavailable":
    "The Odoo operation could not finish. Refresh to check the latest result.",
  "connection.changed":
    "Close this dialog and refresh. The saved connection, settings or record may have changed.",
  "connection.expired": "Check expired. Test the connection again.",
  "connection.renew": "Renew tokens",
  "connection.confirmRenew":
    "Exchange the stored refresh token once and check the new credentials. If the result is uncertain, replace the token pair.",
  "connection.title": "Connection details",
  "connection.check": "Connection check",
  "connection.status": "Delivery",
  "connection.on": "Active",
  "connection.off": "Paused",
  "connection.server": "Server",
  "connection.database": "Database",
  "connection.login": "Service account",
  "connection.pair": "Access and refresh tokens",
  "connection.present": "Stored",
  "connection.empty": "Not configured",
  "connection.edit": "Edit connection",
  "connection.add": "Set up connection",
  "connection.remove": "Clear credentials",
  "connection.test": "Test connection",
  "connection.issue": "Sign in and obtain tokens",
  "connection.activate": "Activate live delivery",
  "connection.pause": "Pause delivery",
  "connection.restricted": "Only authorized administrators can change credentials.",
  "connection.key": "The server needs an encryption key before credentials can be stored.",
  "connection.origins": "No approved HTTPS servers are configured.",
  "connection.lock":
    "The saved connection cannot be decrypted. Restore the server key or clear the connection.",
  "connection.blocked":
    "The server has disabled live delivery. You can still verify a configured connection.",
  "connection.hint":
    "Use an approved HTTPS destination. Saved secrets stay hidden. Pause delivery before editing or testing. Pending requests stay with the previous connection after a change.",
  "connection.last": "Last check",
  "connection.never": "Not checked",
  "connection.expiration": "Token expiry",
  "connection.unknown": "Unavailable from provider",
  "connection.fields": "Recognized CRM fields",
  "connection.accountPassword": "Service account password",
  "connection.appKey": "Application key",
  "connection.accessToken": "Access token",
  "connection.refreshToken": "Refresh token",
  "connection.tokens": "Use a token pair",
  "connection.account": "Use a service account and application key",
  "connection.keep":
    "Leave secrets blank to keep them for the same destination and account. Replace both tokens together.",
  "connection.bad":
    "Complete the selected credential groups. A different destination or account requires new credentials.",
  "connection.saved": "Changes saved.",
  "connection.verified": "The check finished. Review the result below.",
  "connection.confirmActive":
    "This will send new eligible requests to the approved CRM. Confirm the identity check, saved routes and mapping first.",
  "connection.confirmRemove":
    "This clears both credential groups from the server. Existing records are preserved.",
  "connection.confirmTest":
    "Reads the service identity and CRM field metadata. No customer is created.",
  "connection.confirmLogin":
    "Sign in with the stored account to obtain and verify a token pair. Pending requests stay with the previous connection.",
  "connection.confirmPause":
    "New requests stay in the CMS. A request already in progress may finish.",
  "connection.testHint":
    "The check verifies identity, mapped fields and declared creation access. It is valid for 15 minutes and creates no lead.",
  "connection.READY": "Identity and mapped fields verified",
  "connection.AUTH": "Credentials rejected or missing",
  "connection.DENIED": "Access denied",
  "connection.RESPONSE": "Unexpected service response",
  "connection.UNAVAILABLE": "Could not reach the service",
  "connection.FIELDS": "Review mapped fields and CRM permissions",
  "connection.RENEW": "Token renewal needs attention. Replace the token pair before retrying."
} as const;
