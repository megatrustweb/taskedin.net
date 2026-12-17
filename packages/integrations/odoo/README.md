# Odoo CRM adapter

`@taskedin/odoo` models the company's REST lead contract. The background worker uses `createSimulatedOdooService()` in eligible local simulations. The adapter has no default network implementation, environment loader, live credential store or legacy JSON-RPC fallback. The package never reads CMS settings directly. The worker supplies the mapping saved with each eligible request.

## Response handling

```mermaid
flowchart TD
    Claim[Claimed simulation] --> Map[Map allowed fields]
    Map --> Reply{Simulated REST result}
    Reply -->|201 and valid ID| OK[Confirm simulation]
    Reply -->|First 401| Rotate[Rotate once and resubmit]
    Rotate --> Reply
    Reply -->|Retryable rate limit| Retry[Schedule a later attempt]
    Reply -->|Definitive rejection| Stop[Record failure]
    Reply -->|Uncertain outcome| Review[Stop and reconcile]
```

The adapter classifies a response. The [worker](../../../apps/background-worker/README.md) controls the retry budget and stores the final disposition.

## Lead contract

The client constructs a JSON POST to `/mega/v1/leads_create` with `X-Odoo-Database` and a Bearer access token. Only a JSON response with HTTP 201, no reported failure and a positive safe integer in `data.id` confirms creation. The contract is provisional pending provider verification. A simulation receipt always starts with `SIM-`.

| Source             | Lead field                   | Mapping                                                                                                                                           |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request type label | `name`                       | Trimmed label, falling back to “Taskedin service request”                                                                                         |
| CRM policy         | `type`                       | `lead`                                                                                                                                            |
| Name and email     | `contact_name`, `email_from` | Required contact details                                                                                                                          |
| Company and city   | `partner_name`, `city`       | Include each present value only when enabled                                                                                                      |
| Phone              | `phone` or `mobile`          | Send once when present, using the selected field                                                                                                  |
| Message            | `description`                | Preserve text and line breaks, append the optional country code and website source. Quote messages already include the plan and selected modules. |

The mapper discards unsupported fields, attachment URLs and local metadata. Helpdesk delivery is unavailable. The local key travels to the simulator outside the HTTP request. Remote idempotency and reconciliation still need a confirmed provider contract.

## Simulation and retries

The simulator operates entirely in memory with a reserved `.invalid` origin. Tests can pass a sequence of `expired`, `rate-limited`, `rejected`, `lost-reply` or `success` steps directly to its factory. Visitor input cannot select a failure mode. A deterministic digest yields a stable synthetic ID across restarts. The simulator detects changed content for the last 1,000 inserted keys in the same instance by comparing hashes. This cache does not persist or span workers.

An 8-second budget covers credentials, creation, any refresh and one resubmission. Requests are limited to 128 KiB and successful response bodies to 64 KiB. Non-success response bodies are discarded. The adapter returns fixed error codes without provider messages, credentials or customer data.

- HTTP 401 permits one token rotation and one further submission. A second rejection stops delivery.
- HTTP 429 permits a scheduled retry. The client accepts delay seconds or an HTTP date in IMF-fixdate format. Invalid hints or delays beyond 24 hours stop automatic retries.
- HTTP 403 and validation errors are terminal. HTTP 409 needs reconciliation.
- A lost reply, timeout, unexpected success body or server error can follow a committed insert. The client marks the outcome uncertain and stops automatic retries. See [HTTP retry semantics](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2).

## External activation prerequisites

`createOdooService` requires an explicit transport, one trusted canonical HTTPS origin, a database and an `OdooTokenStore`. Only deployment-owned configuration may supply that origin. A future transport must enforce approved egress and DNS destinations, verify TLS, respect cancellation, reject redirects and avoid logging headers or bodies. The package supplies no such external transport.

The client sends the database and refresh token to `/mega/v1/auth/refresh` without a Bearer header. HTTP 200 must return a new `token` and `refresh_token`. A durable store must isolate service identities by environment, origin and database. Its `rotateIfCurrent` operation must acquire an exclusive lock across workers, recheck the observed version, renew once, atomically store both tokens and advance the version before releasing the lock. Quarantine uncertain rotations before another worker can reuse the previous token. Use a private secret manager and review [Bearer transport security](https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2). Only a process-local simulated store is implemented.

## Checks

Run `corepack pnpm --filter @taskedin/odoo test`, `lint` and `typecheck` from the workspace. The build also checks types without emitting JavaScript. The tests use synthetic data and injected responses. See [integrations and jobs](../../../docs/technical/integrations-and-jobs.md) and [worker operation](../../../apps/background-worker/README.md) for persistence, queue ownership and rollout boundaries.
