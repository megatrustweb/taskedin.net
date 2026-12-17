# Forms, integrations, and jobs

The API stores Contact and Pricing requests in PostgreSQL. When local simulation is enabled, a BullMQ worker can exercise the Odoo CRM lead contract in memory. No runtime connects to an external Odoo server. Popup leads and app downloads use separate persistence. The API mailer handles password-reset email.

## Scheduled Blog publication

The API stores the selected instant in UTC on both the article and its linked Page. The schedule endpoint requires both publish permissions and the current Page version. Setting a schedule leaves both records in draft, and canceling it clears both timestamps.

The API checks PostgreSQL for due drafts at startup and every five seconds. It revalidates readiness before committing the publication and audit event together, then invalidates public caches. A valid due schedule survives API restarts. A validation or transaction failure leaves the article in draft and the scheduler can retry.

## Service requests

The Contact form posts to `/api/v1/public/forms/service-request`. It requires a name, valid email, canonical ISO country code, active request type, and bounded message. Optional attachment IDs refer to existing allowed nondeleted media; the endpoint does not accept anonymous file uploads. Optional Turnstile verification checks the configured hostname/action with a bounded timeout.

The [Contact client](../../apps/public-website/src/components/service-request-submission.ts) keeps a UUID v4 for retries of the same input, including a renewed CAPTCHA. The [API](../../apps/backend-api/src/public/submit-contact.ts) checks the fingerprint of the fields and attachment IDs. Replaying the same key and content returns the existing receipt without another enqueue. A changed payload under that key returns 409. Clients that omit the key receive a new server-generated reference on every submission.

The API commits the `FormSubmission` and `OdooSyncLog` together before attempting any enqueue. The receipt includes the request ID, workflow status, sync status and `enqueue.queued`. A false flag can mean that simulation was off, the route was excluded, the request was a replay or Redis did not acknowledge the enqueue in time. The stored request survives all four cases.

Staff manage request status as `NEW`, `IN_PROGRESS`, or `RESOLVED`, independently of Odoo sync state. The Admin lists/details/CSV export use authenticated Forms APIs. CSV cells are escaped for spreadsheet formula safety. Exported submissions contain personal data and belong in private operational storage.

## Pricing quote requests

The same endpoint accepts a [quote payload](api-reference.md#public-read-and-submission-api) with `pricingPlanId`. The API checks the published quote plan, selected modules and active request type, using `pricing_quote` by default. It stores a bilingual snapshot of the selected plan and modules, team size and customer note. The worker receives the plan, team size, module names and note through the existing submission message.

Use one UUID v4 per quote. A matching retry returns the original ID even if the plan has since been archived. A changed payload with the same key returns 409. The API commits the submission and sync log together. The response confirms storage only. The simulation route is always `pricing_quote`, including when the plan selects another active request type.

Staff handle quotes in `/pricing/quote-requests` through the `/forms/quotes` API. Each [stage change](../../packages/shared-types-validation/src/quote-stages.ts) checks the version and records an audit event. Won and lost quotes map to `RESOLVED`. Reopening moves a quote to `IN_REVIEW` and the submission to `IN_PROGRESS`. The standard submissions list and its dashboard counters exclude quotes. The CSV export includes them.

## Odoo delivery

### Eligibility

The [runtime gate](configuration.md#odoo) and [saved Admin settings](admin-dashboard.md#odoo-simulation) must both allow simulation. The [submission policy](../../apps/backend-api/src/odoo/odoo-policy.ts) records the decision, eligible route and field mapping during the submission transaction.

The main dashboard excludes simulations from its Odoo counters. The dedicated Odoo pages show them with a label. Requests originating from public forms retain their normal lifecycle. Staff can distinguish simulated processing by the `odooSimulation` flag in the submissions list and detail and in the quote detail. CSV exports prefix the corresponding status with `SIMULATION_`. Staff-generated synthetic checks stay out of the forms list and export.

| Source                                    | Route                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Contact                                   | Active request type key. `sales_inquiry` and `demo_request` are preselected. `general_inquiry` requires an explicit selection. |
| Pricing                                   | `pricing_quote`, preselected                                                                                                   |
| Admin test                                | First saved route, using a server-generated fixture                                                                            |
| Technical support and other request types | CMS storage only                                                                                                               |
| Popup leads                               | Separate collection, outside the service-request pipeline                                                                      |

New settings start disabled. A log with `simulation=false` stays outside the dispatcher, even if its status is `PENDING`. Enabling a route never imports historical or previously excluded requests. Disabling a route pauses new claims. A previously eligible job can resume if its route is restored. It keeps its original mapping.

### Queue and recovery

The API and worker share an isolated database, Redis instance and queue prefix. Jobs on `odoo-sync-simulation` carry the log and submission IDs, version, reference, target and optional initiating staff ID. The queue ID combines log ID and version. Customer fields stay out of Redis.

```mermaid
sequenceDiagram
    participant API
    participant DB as PostgreSQL
    participant Queue as BullMQ
    participant Worker
    participant Fake as In-memory Odoo adapter
    API->>DB: Commit request, log and eligibility
    opt Eligible for simulation
        API->>Queue: Attempt enqueue after commit
        Worker->>DB: Scan for due work and expired leases
        Worker->>Queue: Recover due jobs
        Queue->>Worker: Versioned job
        Worker->>DB: Check route and claim current version
        Worker->>Fake: Submit lead fields
        Fake-->>Worker: Simulation ID or classified failure
        Worker->>DB: Commit log, request status and audit together
    end
```

The API bounds its enqueue wait to 2.5 seconds. The [dispatcher](../../apps/background-worker/src/dispatch.ts) scans on startup and every five seconds for up to 20 due logs and 20 expired leases per pass. The [worker](../../apps/background-worker/src/delivery-store.ts) checks the route, job identity and version before taking a 60-second lease. A successful claim increments the attempt count and version. A stale job cannot claim the same attempt. A late response cannot overwrite an expired lease.

PostgreSQL owns the retry schedule. BullMQ is configured for one attempt per job version. A retryable refusal schedules `retryAt` using exponential delay plus jitter and respects valid provider retry guidance. A successful simulation stores a `SIM-` identifier and sets both records to `SUCCESS`. Rejection or exhaustion sets `FAILED`. An ambiguous outcome or expired lease also sets `needsReview` and blocks replay. See [operations](operations.md#odoo-simulation-recovery).

A staff retry requires `odoo.read`, `odoo.retry`, the current log version and an eligible failure. It resets the two statuses together, preserves the attempt count and records the audit event before attempting enqueue. The new log version generates a distinct job ID. An enqueue acknowledgement does not confirm completion.

## Mapping and transport

The [adapter contract](../../packages/integrations/odoo/README.md) documents the field map, token renewal and failure rules. The simulated client uses the custom REST lead contract and validates a positive numeric ID in a 201 response. One 401 can trigger an exclusive token rotation followed by one resubmission. No Helpdesk, file transfer, automatic contact creation or reverse sales-stage synchronization is implemented.

The simulator's deterministic ID demonstrates local replay behavior. External delivery still needs an approved HTTPS destination, an isolated service identity, distributed secret storage, confirmed field and routing rules, and a provider-enforced duplicate prevention and reconciliation contract. Staging stays disabled.

## Popup leads

Contact-popup submissions post to `/public/popup-leads` with campaign ID, public revision, Page ID, language, a client idempotency UUID, and bounded contact fields. The service validates active campaign context and page eligibility. Plain-text controls reject markup/control characters. Stored records retain campaign labels/revision/path so staff can understand the context after later campaign changes.

Admin search uses `POST /forms/popup-leads/search` with body filters. Detail and status endpoints use `forms.read/write`; status changes carry optimistic version preconditions. Popup leads are not exported into the Odoo service-request queue by the current implementation.

## App downloads and mail

Download sections use managed app-store destinations. The scan endpoint validates a published section, increments platform counters, and returns platform/chooser data. Public handlers perform the redirect or show options. QR codes and platform destinations must remain available and unmirrored in both language directions.

Password-reset mail supports disabled local delivery or validated SMTP. Staging uses isolated mail capture without a public inbox listener. Do not treat captured staging mail as successful external email delivery or configure production sending from placeholder sender data.

Source: [public submission service](../../apps/backend-api/src/public/public.service.ts), [queue producer](../../apps/backend-api/src/odoo/odoo-queue.service.ts), [worker](../../apps/background-worker/src/index.ts), [Odoo adapter](../../packages/integrations/odoo/src/index.ts), and [popup lead service](../../apps/backend-api/src/popup-leads/popup-lead-submission.service.ts).
