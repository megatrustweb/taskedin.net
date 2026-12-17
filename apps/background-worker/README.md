# Background worker

`@taskedin/background-worker` runs a local CRM lead simulation for eligible Contact and Pricing quote submissions and for synthetic Admin checks. It consumes the dedicated BullMQ `odoo-sync-simulation` queue. The only connector wired into the worker is the in-memory simulator from [the Odoo package](../../packages/integrations/odoo/README.md). It never reads real Odoo credentials or contacts an Odoo server. Popup leads, Helpdesk tickets, attachments, email and publishing are outside this worker.

## Job lifecycle

```mermaid
flowchart TD
    Boot[Read runtime and routing policy] --> Active{Simulation enabled?}
    Active -->|No| Idle[Standby]
    Active -->|Yes| Queue[Receive versioned job]
    Queue --> Claim{Claim current attempt?}
    Claim -->|No| Skip[Skip stale work]
    Claim -->|Yes| Sim[Run local lead mapping and simulation]
    Sim --> Outcome{Outcome}
    Outcome -->|Confirmed| Success[Save simulated ID]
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
4. Enable simulation and the desired CRM routes through Admin with `odoo.configure`. Use the synthetic check to exercise the pipeline. A simulated success has a `SIM-` identifier. It establishes local behavior only.

When disabled, the production-mode entry point remains idle to preserve container liveness. The separate health probe checks database and Redis connectivity. The worker consumes no jobs in that mode.

## Delivery guarantees

- The API stores durable intent with each eligible request. Every five seconds [the dispatcher](src/dispatch.ts) scans at most 20 due simulations and 20 expired leases without overlapping scans. A missed enqueue remains recoverable. Historical requests and records captured while routing was disabled remain ineligible.
- Jobs contain identity, target, version and optional staff reference. The worker checks current routes before dispatch and again during the [transactional claim](src/delivery-store.ts). A single conditional update verifies the simulation flag, CRM destination, due time, log and submission identities, version, review flag and absence of an external ID or active lease. Only the claimant loads the selected contact fields. Mapping preferences are captured at submission.
- The claim increments the cumulative attempt count and version and reserves the record for 60 seconds. The [processor](src/process-delivery.ts) calls the simulator outside the transaction. Completion requires an unexpired matching claim. Log status, form sync status and a bounded outcome audit event commit together.
- PostgreSQL owns retries. BullMQ gets one attempt per version and removes finalized jobs. [Versioned job IDs](https://docs.bullmq.io/guide/jobs/job-ids) prevent an old queue entry from suppressing a later authorized attempt. The default budget is three attempts and exponential backoff starts at 30 seconds. `ODOO_SYNC_MAX_ATTEMPTS` accepts 1–10 and `ODOO_SYNC_BACKOFF_MS` accepts 1–300000. [The retry policy](src/delivery-policy.ts) adds jitter, respects supported retry guidance and stops automatic retries at the budget. A manual retry after exhaustion allows one further attempt without resetting the count.
- Lost acknowledgements, invalid success IDs and expired leases fail with `needsReview`. Reconcile the external outcome before any future live replay. Automated recovery and ordinary manual retry exclude these records. Simulation cannot establish real remote uniqueness.

## Verification

```sh
corepack pnpm --filter @taskedin/background-worker test
corepack pnpm --filter @taskedin/background-worker lint
corepack pnpm --filter @taskedin/background-worker typecheck
corepack pnpm --filter @taskedin/background-worker build
```

The [PostgreSQL suite](src/worker.integration.test.ts) opts in only through `ODOO_QA_DATABASE_URL`. It requires an isolated migrated database named `taskedin_odoo_qa` on `127.0.0.1` with the single query parameter `schema=odoo_worker_qa`. Keep other writers off that disposable schema. Tests temporarily configure the seeded settings row, restore it under a version check and remove only their own synthetic requests, logs and outcome audits. They use an in-memory queue stub and the simulator.

See [integrations and jobs](../../docs/technical/integrations-and-jobs.md), [configuration](../../docs/technical/configuration.md), [operations](../../docs/technical/operations.md) and [testing](../../docs/technical/testing.md).
