# Background worker

`@taskedin/background-worker` processes eligible Contact, Pricing quote and opt-in popup submissions through the [Odoo CRM adapter](../../packages/integrations/odoo/README.md). It consumes `odoo-sync-simulation` for local simulation or `odoo-sync-live` for separately activated external delivery. Local Admin simulation uses the simulator. The API separately handles an authorized, server-generated live trial. Helpdesk tickets, attachments, email and publishing are outside this worker.

## Job lifecycle

```mermaid
flowchart TD
    Boot[Read runtime and routing policy] --> Active{Delivery mode}
    Active -->|Disabled| Idle[Standby]
    Active -->|Simulation| Local[Local simulation queue]
    Active -->|Live| Remote[Live queue]
    Local --> Queue[Receive versioned job]
    Remote --> Queue
    Queue --> Claim{Claim current attempt?}
    Claim -->|No| Skip[Skip stale work]
    Claim -->|Yes| Send[Use the matching adapter and connection]
    Send --> Outcome{Outcome}
    Outcome -->|Confirmed| Success[Save verified receipt]
    Outcome -->|Retryable within budget| Backoff[Persist next due time]
    Backoff --> Queue
    Outcome -->|Rejected or exhausted| Failure[Record failure]
    Outcome -->|Uncertain or expired| Review[Require review before replay]
```

A healthy container may be on standby. Check the environment gate before investigating an empty queue. Inspect [the dispatcher](src/dispatch.ts) for missed work and [the delivery store](src/delivery-store.ts) for an attempt that cannot be claimed.

## Local operation

1. Use a migrated development or disposable test database, an isolated Redis namespace and synthetic data. Set matching `DATABASE_URL`, `REDIS_URL` and `QUEUE_PREFIX` for the API and worker. The default queue prefix is `taskedin-odoo-simulation`.
2. Set `ODOO_SIMULATION_ENABLED=true` and keep `ODOO_SYNC_ENABLED=false` on both processes. Only local, development or test application environments with a compatible Node environment are eligible. [Shared policy](../../packages/shared-types-validation/src/odoo.ts) owns the gates. Deployed environments remain disabled.
3. Run `corepack pnpm dev:worker` from the root. This command loads the root development environment. The package's `start` command expects explicit runtime configuration. Imports have no startup side effects. `TASKEDIN_WORKER_AUTOSTART=false` suppresses command-line startup.
4. Enable simulation and select CRM routes at `/forms/odoo/settings` with `odoo.read` and `odoo.configure`. Run the synthetic check and inspect `/forms/odoo`. A `SIM-` identifier confirms local processing only.

When disabled, the production-mode entry point remains idle to preserve container liveness. The separate health probe checks database and Redis connectivity. The worker consumes no jobs in that mode.

## Live delivery boundary

The [runtime settings](../../docs/technical/configuration.md#odoo) require the live flag on, simulation off, approved origins and the matching profile key in the API and worker. Staff must complete a recent connection check and explicitly activate the saved profile. A deployment alone leaves delivery off.

The worker accepts only records bound to the current active connection. The [token store](../../packages/database/scripts/odoo-connection.ts) verifies that binding before supplying credentials to the adapter. A 401 allows one exclusive renewal and resubmission. Failed or interrupted rotation can block the saved pair. Follow [Odoo recovery](../../docs/technical/operations.md#odoo-recovery) before any further activation.

## Delivery guarantees

- The API stores durable intent with each eligible request. Every five seconds [the dispatcher](src/dispatch.ts) scans at most 20 due records for the selected mode and 20 expired leases without overlapping scans. A missed enqueue remains recoverable. Historical requests and records captured while routing was disabled remain ineligible.
- Jobs contain identity, target, version and optional staff reference. The worker checks current routes before dispatch and again during the [transactional claim](src/delivery-store.ts). A single conditional update verifies the simulation marker or live binding, CRM destination, due time, log and submission identities, version, review flag and absence of an external ID or active lease. Only the claimant loads the selected contact fields. Mapping preferences are captured at submission.
- The claim increments the cumulative attempt count and version and reserves the record for 60 seconds. The [processor](src/process-delivery.ts) calls the selected adapter outside the transaction. Completion requires an unexpired matching claim. Live success requires a matching readback and records `verifiedAt`. A receipt with a failed readback retains its external ID and requires review. Log status, form or popup sync status and a bounded outcome audit event commit together.
- PostgreSQL owns retries. BullMQ gets one attempt per version and removes finalized jobs. [Versioned job IDs](https://docs.bullmq.io/guide/jobs/job-ids) prevent an old queue entry from suppressing a later authorized attempt. Admin overrides for attempts and delay apply to subsequent delivery decisions. Clearing an override restores the environment default. The default budget is three attempts and exponential backoff starts at 30 seconds. `ODOO_SYNC_MAX_ATTEMPTS` accepts 1–10 and `ODOO_SYNC_BACKOFF_MS` accepts 1–300000. [The retry policy](src/delivery-policy.ts) adds jitter, respects supported retry guidance and stops automatic retries at the budget. A manual retry after exhaustion allows one further attempt without resetting the count.
- Lost acknowledgements, invalid success IDs and expired leases fail with `needsReview`. Reconcile uncertain live results with the provider. Automated recovery and ordinary manual retry exclude these records. Simulation cannot establish real remote uniqueness.

## Verification

```sh
corepack pnpm --filter @taskedin/background-worker test
corepack pnpm --filter @taskedin/background-worker lint
corepack pnpm --filter @taskedin/background-worker typecheck
corepack pnpm --filter @taskedin/background-worker build
```

The [PostgreSQL suite](src/worker.integration.test.ts) opts in only through `ODOO_QA_DATABASE_URL`. It requires an isolated migrated database named `taskedin_odoo_qa` on `127.0.0.1` with the single query parameter `schema=odoo_worker_qa`. Keep other writers off that disposable schema. Tests temporarily configure the seeded settings row, restore it under a version check and remove only their own synthetic requests, logs and outcome audits. They use an in-memory queue stub and the simulator.

See [integrations and jobs](../../docs/technical/integrations-and-jobs.md), [configuration](../../docs/technical/configuration.md), [operations](../../docs/technical/operations.md) and [testing](../../docs/technical/testing.md).
