# Staff security and email

The dashboard uses the same-origin `/api/v1` endpoints. The features below are for staff accounts. The API stores settings and audit records in PostgreSQL. An account must have the relevant permission, present its current password and, when enrolled, a second factor to change sensitive settings. Administrative writes check the trusted dashboard origin.

| Dashboard                                                | Operation                                                      | Permission                                              |
| -------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| `/system/security`                                       | Read protection status, sign-in policy and current sessions    | `system.read`                                           |
| `/system/security`                                       | Save sign-in policy                                            | `system.write`                                          |
| `/system/security`                                       | Revoke another session                                         | `system.sessions.revoke`                                |
| `/profile`                                               | Set up or disable the signed-in user's authenticator           | Signed-in staff                                         |
| `/system/email`                                          | Inspect delivery mode and policy                               | `system.read`                                           |
| `/system/email`                                          | Enable or pause delivery and edit sender name or reply address | `system.write`                                          |
| `/system/email`                                          | Inspect, change or remove the SMTP provider                    | `system.read`, `system.write`, `system.email.configure` |
| `/system/email`                                          | Send a test to the operator's own address                      | `system.email.test`                                     |
| `/system/email/templates`, `/system/email/notifications` | Read or edit bilingual copy, delivery language and recipients  | `system.read` to view, `system.write` to change         |
| `/system/email/logs`                                     | Filter delivery attempts by event and status                   | `system.read`                                           |

Policy, provider and template writes carry a version. Reload the resource before retrying a stale edit. Empty policy limits restore server defaults.

## Sign-in and sessions

Cookie-authenticated changes require the exact configured dashboard origin. In development only (`APP_ENV=local` normalizes to `development`), a loopback origin on the same protocol and explicit admin port can be used if it is also listed exactly in `CORS_ORIGINS`. This allows a local browser and a LAN device to use the same instance. The public website's port is excluded. An origin mismatch returns `ADMIN_ORIGIN_REQUIRED` before password verification. A failed proof returns `VERIFICATION_FAILED`.

The Server protection panel separates the effective account and source limits and their time windows. It also reports staff authenticator coverage, CAPTCHA availability and requirements, and whether session cookies require HTTPS.

- The API applies the account failure threshold (3–10) and source request threshold (5–30) to new sign-in attempts. The existing Redis and development memory stores retain their windows, existing counters and progressive blocking rules.
- A configured password minimum (12–64 characters) applies to staff setup, temporary passwords, password changes and resets. Existing passwords continue to work.
- Normal session lifetime (5–1440 minutes), remembered lifetime (1–90 days) and the persistent sign-in option apply at issuance. Previously issued sessions keep their signed expiry.
- The dashboard lists up to 500 recent active session records, with the current session marked. Login records a digest of the token identifier. A valid legacy session is registered on first use if the account has no enabled authenticator. The guard checks revocation and account version on each protected request. Use logout for the current session.
- CAPTCHA protection for service requests and pricing quotes requires configured Turnstile credentials. Operators can require it in Security when configured. A server mandate cannot be switched off in the dashboard. Popup forms remain separate.

## Authenticator enrollment

Enrollment is optional by default. Start it in Profile or Security and scan the locally rendered QR code. Confirm a six-digit code within ten minutes in the same browser session. Store the ten single-use recovery codes securely when first displayed. Enrollment and disablement revoke the account's other tracked sessions. Login and sensitive confirmations accept an unused recovery code instead of a six-digit authenticator code.

Security administrators can require enrollment for specific roles. Changing the required roles needs an enrolled operator and fresh password and second-factor verification. Review the enrollment counts before saving. Every account assigned to a selected role must already be enrolled, including inactive members. First assign a new employee a suitable unrestricted role with minimum privileges, then let them enroll in Profile before promoting them. The API checks individual and bulk role assignments, blocks disabling a required factor or deleting a protected role, and rejects session registration if an account no longer meets its role requirement. Role requirements, assignment and factor removal use a shared transaction-scoped PostgreSQL advisory lock.

The API encrypts TOTP seeds with AES-256-GCM using a per-account key derived by HKDF. Recovery codes are stored as keyed hashes. Set a stable, private `MFA_ENCRYPTION_KEY` of at least 32 characters before enrolling users. If absent, the API derives separate MFA keys from `PASSWORD_RESET_TOKEN_SECRET`. Retain the original key securely with recovery material. Changing the source key or switching from the fallback requires a coordinated migration or prior re-enrollment plan. Simply replacing it makes both seeds and recovery codes unusable.

## Account email flow

```mermaid
flowchart TD
    Start[Reset or invitation request] --> Ready{Delivery allowed and configured?}
    Ready -->|No| Stop[Skip issuance]
    Ready -->|Yes| Create[Issue single-use credential]
    Create --> Send[Send account message]
    Send --> Accepted{Transport accepts?}
    Accepted -->|No| Revoke[Invalidate new credential]
    Accepted -->|Yes| Use[Wait for redemption or expiry]
```

The public reset response stays generic. Review the delivery log without exposing the link. Transport acceptance and inbox delivery are separate observations.

## Mail delivery

The API reads the active provider and delivery policy on each send. The same settings govern password resets, account invitations, password notices, staff notifications, retries and tests. **Allow outbound email** pauses or resumes all of these independently of provider selection.

Until an operator saves a dashboard provider, `MAIL_TRANSPORT` selects server delivery and defaults to disabled. The legacy `EMAIL_PROVIDER` value alone does not enable mail. The server SMTP configuration uses `ADMIN_SITE_URL`, `SMTP_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_TLS_MODE` and an optional paired `SMTP_USERNAME` and `SMTP_PASSWORD`. The dashboard never imports those credentials.

### Configure a provider

1. Set a valid `ADMIN_SITE_URL`, a private `INTEGRATION_ENCRYPTION_KEY` and a comma-separated list of exact trusted SMTP hostnames in `SMTP_ALLOWED_HOSTS` on the API. Keep the key in protected server storage and retain it for recovery. Restrict outbound network access to the approved destinations.
2. In **Email settings**, choose **Configure provider**. Select the approved host, TLS mode, port and sender address. If the provider requires authentication, enter its username. Confirm your own identity and supply the provider password in the separate SMTP field. With unchanged host, port, security mode and username, leave the SMTP password blank to retain it. Turning off SMTP authentication removes both credentials.
3. Saving activates the dashboard profile even if the previous server transport was disabled. Check the independent delivery switch and use **Send test to my account**. Review the result and email log before retrying. **Restore server settings** removes the entire saved profile and reverts to the server configuration. The delivery switch retains its previous state.

The API validates dashboard destinations on every send. External hosts require TLS on connect or mandatory STARTTLS. The connection uses a checked public address and verifies the original hostname for TLS. A DNS response containing a restricted address blocks delivery. Outside production, an explicitly approved loopback host or private `mailpit` service permits capture on port 1025 without SMTP credentials. An unreadable saved profile or a withdrawn host stops delivery until the configuration is repaired or explicitly restored.

`GET /system/email/provider` returns approved choices, status, version and saved non-secret settings including password presence. `PATCH /system/email/provider` requires fresh proof, the current version and `settings` containing `host`, `port`, `tls`, `sender`, `username` and the write-only `secret`. Send `settings: null` for explicit restoration. A single transaction updates the encrypted profile and records the actor, version and dashboard override state. No password or transport response appears in the audit metadata.

### Test and diagnose

`POST /system/email/test` accepts fresh proof, `language`, `providerVersion` and `policyVersion` from the current email overview. The API resolves the destination from the verified active staff account. Stale versions require a reload. The endpoint accepts up to three requests per minute.

Test delivery distinguishes an SMTP server accepting a message from local capture. Neither confirms inbox delivery. A pending record without a later result requires investigation before any manual resend. Logs store the event, locale, a masked recipient, status and a generic failure code.

The reset endpoint always returns a generic response and never returns a reset token. When delivery is unavailable it skips issuance. For staff without a password, invitations require working mail. Otherwise use a temporary password. Invitation links expire in 60 minutes, are tied to the target staff version and activate only a disabled account with no password. Resending replaces the existing link. New reset and invitation links carry the token in a URL fragment which the dashboard clears after reading.

Template copy is plain text. Both languages need exactly one `{{link}}`. Password reset and invitation templates also require one `{{minutes}}`. The account owner is the sole recipient of reset, invitation and password-change messages. For other events, choose up to ten active staff with the matching permission.

| Notification                | Required destination access |
| --------------------------- | --------------------------- |
| Contact request             | `forms.read`                |
| Quote request               | `quotes.read`               |
| Popup lead                  | `popup_leads.read`          |
| Integration enqueue failure | `odoo.read`                 |
| Sign-in policy change       | `system.read`               |

The API rechecks recipient access at dispatch. Notifications link to dashboard views and omit visitor details. Post-commit notifications are best effort. They do not delay a successful submission. Reset and invitation issuance waits for a transport result and invalidates the new credential on delivery failure.

From the email log, `POST /system/email/logs/:id/retry` allows manual retries only for staff notifications with an explicit SMTP rejection. It requires `system.read`, `system.write`, `system.jobs.retry` and fresh proof of identity. Each failed attempt can be claimed once. At most three attempts are allowed in a chain. Access and notification recipients are rechecked before sending. Test messages, account messages and uncertain transport results cannot be replayed.
