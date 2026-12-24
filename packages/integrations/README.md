# Integration packages

This directory groups external-system adapters. Each child is an independent pnpm workspace and must keep transport/configuration separate from CMS domain state and queue processing.

## Processing ownership

```mermaid
flowchart LR
    API[API] -->|Persist intent| DB[(PostgreSQL)]
    Worker[Delivery worker] -->|Claim eligible version| DB
    Worker -->|Mapped lead| Adapter[Mode-specific CRM adapter]
    Adapter -->|Classified result| Worker
    Worker -->|Record outcome| DB
```

Queue data contains references. Contact details stay with the authorized database read and are supplied to the adapter only after a successful claim.

The [Odoo adapter](odoo/README.md), exposed as `@taskedin/odoo`, maps CRM leads and validates the REST response contract. The backend records request eligibility and attempts the initial enqueue. The worker owns scheduling, recovery and status updates. Its in-memory simulator provides synthetic receipts without contacting Odoo. The separate live mode binds each eligible delivery to an approved connection and verifies the returned record.

This grouping directory has no `package.json` or runnable scripts. Use the child workspace commands and read [integrations and jobs](../../docs/technical/integrations-and-jobs.md) for delivery gates, repeat detection and recovery.
