export const enSmtpMessages = {
  "system.smtp.provider": "SMTP provider",
  "system.smtp.server": "Server configuration",
  "system.smtp.dashboard": "Dashboard configuration",
  "system.smtp.source": "Active settings",
  "system.smtp.host": "SMTP host",
  "system.smtp.port": "Port",
  "system.smtp.encryption": "Connection security",
  "system.smtp.username": "SMTP username",
  "system.smtp.secret": "SMTP password or app password",
  "system.smtp.keep": "Leave blank to keep the saved password.",
  "system.smtp.newSecret": "Enter the provider password for this connection.",
  "system.smtp.auth": "Sign in to the SMTP server",
  "system.smtp.saved": "Password saved",
  "system.smtp.noAuth": "No authentication",
  "system.smtp.tls": "TLS on connect",
  "system.smtp.starttls": "Require STARTTLS",
  "system.smtp.capture": "Local capture only",
  "system.smtp.choose": "Select an approved host",
  "system.smtp.setup": "Configure provider",
  "system.smtp.edit": "Edit provider",
  "system.smtp.restore": "Restore server settings",
  "system.smtp.restoreConfirm":
    "Remove the dashboard configuration and its saved password. Delivery will use the server configuration, which may be disabled.",
  "system.smtp.unavailable":
    "The server needs an encryption key and a valid dashboard address before you can save a provider.",
  "system.smtp.blocked":
    "Delivery is paused because the saved provider is unavailable. Check the server encryption key and approved hosts.",
  "system.smtp.noHosts":
    "No SMTP hosts are approved yet. Ask the server administrator to add the provider to the allowed hosts.",
  "system.smtp.confirm": "Save SMTP provider",
  "system.smtp.warning":
    "This change applies to all outgoing mail, including password resets and staff invitations. Verify your identity to continue.",
  "system.smtp.changed": "Provider settings saved.",
  "system.smtp.restored": "Server settings restored.",
  "system.smtp.locked": "Save or cancel your edits before sending a test.",
  "system.smtp.accepted":
    "The SMTP server accepted the test message. Check your inbox to confirm delivery.",
  "system.smtp.captured": "The test message reached the local inbox only."
} as const;
