# Forms, integrations, and jobs

The API stores Contact and Pricing requests in PostgreSQL. Staff select eligible CRM routes and field mappings in [Forms](admin-dashboard.md#odoo-in-forms). A BullMQ worker processes local simulations or separately authorized live requests. Both modes default off. Popup leads and app downloads have separate records. The API handles [SMTP delivery](system-security-mail.md#mail-delivery).

## Scheduled Blog publication

The API stores the selected instant in UTC on both the article and its linked Page. The schedule endpoint requires both publish permissions and the current Page version. Setting a schedule leaves both records in draft, and canceling it clears both timestamps.

The API checks PostgreSQL for due drafts at startup and every five seconds. It revalidates readiness before committing the publication and audit event together, then invalidates public caches. A valid due schedule survives API restarts. A validation or transaction failure leaves the article in draft and the scheduler can retry.

## Service requests

The Contact form posts to `/api/v1/public/forms/service-request`. It requires a name, valid email, canonical ISO country code, active request type, and bounded message. Optional attachment IDs refer to existing allowed nondeleted media; the endpoint does not accept anonymous file uploads. Optional Turnstile verification checks the configured hostname/action with a bounded timeout.

The [Contact client](../../apps/public-website/src/components/service-request-submission.ts) keeps a UUID v4 for retries of the same input, including a renewed CAPTCHA. The [API](../../apps/backend-api/src/public/submit-contact.ts) checks the fingerprint of the fields and attachment IDs. Replaying the same key and content returns the existing receipt without another enqueue. A changed payload under that key returns 409. Clients that omit the key receive a new server-generated reference on every submission.

The API commits the `FormSubmission` and `OdooSyncLog` together before attempting any enqueue. The receipt includes the request ID, workflow status, sync status and `enqueue.queued`. A false flag can mean that delivery was off, the route was excluded, the request was a replay or Redis did not acknowledge the enqueue in time. The stored request survives all four cases.

Staff manage request status as `NEW`, `IN_PROGRESS`, or `RESOLVED`, independently of Odoo sync state. The Admin lists/details/CSV export use authenticated Forms APIs. CSV cells are escaped for spreadsheet formula safety. Exported submissions contain personal data and belong in private operational storage.

## Pricing quote requests

The same endpoint accepts a [quote payload](api-reference.md#public-read-and-submission-api) with `pricingPlanId`. The API checks the published quote plan, selected modules and active request type, using `pricing_quote` by default. It stores a bilingual snapshot of the selected plan and modules, team size and customer note. The worker receives the plan, team size, module names and note through the existing submission message.

Use one UUID v4 per quote. A matching retry returns the original ID even if the plan has since been archived. A changed payload with the same key returns 409. The API commits the submission and sync log together. The response confirms storage only. The CRM route is always `pricing_quote`, including when the plan selects another active request type.

Staff handle quotes in `/pricing/quote-requests` through the `/forms/quotes` API. Each [stage change](../../packages/shared-types-validation/src/quote-stages.ts) checks the version and records an audit event. Won and lost quotes map to `RESOLVED`. Reopening moves a quote to `IN_REVIEW` and the submission to `IN_PROGRESS`. The standard submissions list and its dashboard counters exclude quotes. CSV export includes them only for staff with quote read access.

## Odoo delivery

### Eligibility

The [runtime gate](configuration.md#odoo) and [Admin settings](admin-dashboard.md#odoo-in-forms) determine delivery. The [submission policy](../../apps/backend-api/src/odoo/odoo-policy.ts) records the route and field mapping in the submission transaction.

| Mode         | Eligibility                                                                                      | Queue                  |
| ------------ | ------------------------------------------------------------------------------------------------ | ---------------------- |
| `DISABLED`   | CMS storage only                                                                                 | None                   |
| `SIMULATION` | The local simulator and the saved simulation switch are enabled for the route                    | `odoo-sync-simulation` |
| `LIVE`       | The server permits live delivery and staff activated the verified connection for selected routes | `odoo-sync-live`       |

The main dashboard excludes simulations from its Odoo counters. The Odoo log and totals show them with a label. Requests originating from public forms retain their normal lifecycle. Staff can distinguish simulated processing by the `odooSimulation` flag in the submissions list and detail and in the quote detail. CSV exports prefix the corresponding status with `SIMULATION_`. Staff-generated synthetic checks stay out of the forms list and export.

| Source                                    | Route                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Contact                                   | Active request type key. `sales_inquiry` and `demo_request` are preselected. `general_inquiry` requires an explicit selection. |
| Pricing                                   | `pricing_quote`, preselected                                                                                                   |
| Admin simulation test                     | First saved route, using a server-generated fixture                                                                            |
| Technical support and other request types | CMS storage only                                                                                                               |
| Popup leads                               | Separate inbox with opt-in `popup_lead` routing for all or selected contact campaigns                                          |

New settings start disabled. A pending record without either a simulation marker or a live binding stays in the CMS. Enabling a route never imports historical or previously excluded requests. Disabling a route pauses new claims. Eligible work can resume if the route and original delivery scope are restored. It retains the original mapping. Saving the connection or issuing new tokens via account login creates a new binding, so old requests cannot move to the new profile. Routine token renewal retains the existing binding.

### Duplicate and repeat windows

The [intake service](../../apps/backend-api/src/public/intake-repeats.ts) serializes the request key and normalized content in the submission transaction. The fingerprint includes route-specific details such as quote options or campaign identity. A retry using the same key returns its original receipt. Reusing a bound key with changed content returns 409. Legacy records retain their original key rules.

For new keys, an identical request within five minutes returns the original receipt silently. After that, up to 24 hours from the original, it increments the repeat count once per new key and updates the last repeat time. Both cases skip additional notifications and deliveries. The longer configured window sets the outer limit. Set both windows to zero to disable content matching. This applies even when the connector is paused. Historical requests do not gain fingerprints retroactively.

### Queue and recovery

The API and worker share an isolated database, Redis instance and queue prefix. Jobs carry log and submission IDs, version, reference, target and optional initiating staff ID. The queue ID combines log ID and version. Customer fields, tokens and connection details stay out of Redis.

```mermaid
sequenceDiagram
    participant API
    participant DB as PostgreSQL
    participant Queue as BullMQ
    participant Worker
    participant Adapter as Active CRM adapter
    API->>DB: Commit request, log and eligibility
    opt Eligible for active delivery mode
        API->>Queue: Attempt enqueue after commit
        Worker->>DB: Scan for due work and expired leases
        Worker->>Queue: Recover due jobs
        Queue->>Worker: Versioned job
        Worker->>DB: Check route and claim current version
        Worker->>Adapter: Submit lead fields
        Adapter-->>Worker: Matched receipt or classified failure
        Worker->>DB: Commit log, request status and audit together
    end
```

The API bounds its enqueue wait to 2.5 seconds. The [dispatcher](../../apps/background-worker/src/dispatch.ts) scans on startup and every five seconds for up to 20 due logs and 20 expired leases per pass. The [worker](../../apps/background-worker/src/delivery-store.ts) checks the route, job identity and version before taking a 60-second lease. A successful claim increments the attempt count and version. A stale job cannot claim the same attempt. A late response cannot overwrite an expired lease.

PostgreSQL owns the retry schedule. BullMQ is configured for one attempt per job version. A retryable refusal schedules `retryAt` using exponential delay plus jitter and respects valid provider retry guidance. Success records a `SIM-` identifier for simulation or a validated numeric ID for live creation and sets both records to `SUCCESS`. Rejection or exhaustion sets `FAILED`. An ambiguous outcome or expired lease also sets `needsReview` and blocks replay. See [operations](operations.md#odoo-recovery).

A staff retry requires `odoo.read`, `odoo.retry`, the current log version and an eligible failure. It resets the two statuses together, preserves the attempt count and records the audit event before attempting enqueue. The new log version generates a distinct job ID. An enqueue acknowledgement does not confirm completion.

## Mapping and transport

The [adapter](../../packages/integrations/odoo/README.md) uses the custom REST lead contract and validates a positive numeric ID in an HTTP 201 response. Live success also requires a readback by ID, stable submission reference and mapped fields. Unknown outcomes with no ID can be reconciled only by a unique reference and field match within 200 records and the 8-second deadline. Readback failures preserve any ID and require review. An HTTP 401 during creation permits one exclusive token renewal followed by one resubmission. The [database token store](../../packages/database/scripts/odoo-connection.ts) checks the binding and version, claims the saved pair and persists the rotated credentials with an audit event. A failure after claiming a token can require operator recovery. Helpdesk, file transfer, automatic contact creation and reverse sales-stage synchronization are outside this connector.

[Connection checks](api-reference.md#odoo-api) verify the service identity, explicit create and read permissions in the model metadata and the allowed CRM fields before activation. Tests can use injected responses without opening an external connection. A local receipt proves simulator behavior only. Confirm the provider's permissions, accepted fields, duplicate handling and reconciliation process independently before approving real creation. Staging and production remain disabled.

## Popup leads

Contact-popup submissions post to `/public/popup-leads` with campaign ID, public revision, Page ID, language, a client idempotency UUID, and bounded contact fields. The service validates active campaign context and page eligibility. Plain-text controls reject markup/control characters. Stored records retain campaign labels/revision/path so staff can understand the context after later campaign changes.

Admin search uses `POST /forms/popup-leads/search` with body filters. Detail and status endpoints use `popup_leads.read` and `popup_leads.write`. Status changes carry optimistic version preconditions. When enabled, popup routing uses a separate popup foreign key on the same queue. The provider receives the contact name, email, phone, role, campaign label and optionally company. Page paths, files and campaign configuration stay in the CMS.

## App downloads and mail

Download sections use managed app-store destinations. The scan endpoint validates a published section, increments platform counters, and returns platform/chooser data. Public handlers perform the redirect or show options. QR codes and platform destinations must remain available and unmirrored in both language directions.

The API reads a saved [SMTP provider](system-security-mail.md#configure-a-provider) or the server mail configuration and applies the delivery policy before sending. Mail tests go to the verified staff address. Staging uses isolated capture without a public inbox listener. A local capture, SMTP acceptance and confirmed inbox delivery are distinct results.

Source: [public submission service](../../apps/backend-api/src/public/public.service.ts), [queue producer](../../apps/backend-api/src/odoo/odoo-queue.service.ts), [worker](../../apps/background-worker/src/index.ts), [Odoo adapter](../../packages/integrations/odoo/src/index.ts), and [popup lead service](../../apps/backend-api/src/popup-leads/popup-lead-submission.service.ts).
