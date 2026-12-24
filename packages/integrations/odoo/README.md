# Odoo CRM adapter

`@taskedin/odoo` models the company's REST lead contract. The [worker](../../../apps/background-worker/README.md) uses `createSimulatedOdooService()` in local simulation and injects an approved HTTPS transport and database token store into `createOdooService()` for authorized live work. The package receives the field mapping captured with each eligible request. It reads no CMS or environment settings directly. There is no legacy JSON-RPC fallback.

## Response handling

```mermaid
flowchart TD
    Claim[Claimed delivery] --> Map[Map allowed fields]
    Map --> Reply{REST result}
    Reply -->|201 and valid ID| Read{Record verified?}
    Read -->|Yes| OK[Confirm delivery]
    Read -->|No| Review[Stop and reconcile]
    Reply -->|First 401| Rotate[Rotate once and resubmit]
    Rotate --> Reply
    Reply -->|Retryable rate limit| Retry[Schedule a later attempt]
    Reply -->|Definitive rejection| Stop[Record failure]
    Reply -->|Uncertain outcome| Review[Stop and reconcile]
```

The adapter classifies a response. The [worker](../../../apps/background-worker/README.md) controls the retry budget and stores the final disposition.

## Lead contract

The client constructs a JSON POST to `/mega/v1/leads_create` with `X-Odoo-Database` and a Bearer access token. Only a JSON response with HTTP 201, no reported failure and a positive safe integer in `data.id` confirms creation. The connector then requests `GET /mega/v1/leads_read?page=1&page_size=20` and verifies the ID, database, reference and sent fields. The response must carry the expected page and page size. A failed read retains the receipt and blocks automatic replay. A simulation receipt always starts with `SIM-`.

| Source             | Lead field                   | Mapping                                                                                                                                           |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request type label | `name`                       | Trimmed label, falling back to “Taskedin service request”                                                                                         |
| CRM policy         | `type`                       | `lead`                                                                                                                                            |
| Name and email     | `contact_name`, `email_from` | Required contact details                                                                                                                          |
| Company and city   | `partner_name`, `city`       | Include each present value only when enabled                                                                                                      |
| Phone              | `phone` or `mobile`          | Send once when present, using the selected field                                                                                                  |
| Message            | `description`                | Preserve text and line breaks, append the optional country code and website source. Quote messages already include the plan and selected modules. |

The mapper discards unsupported fields, attachment URLs and local metadata. Helpdesk delivery is unavailable. The local key travels to the simulator outside the HTTP request. The last description line contains a stable reference derived from the internal submission ID. The mapper escapes text for Odoo's HTML field. The [reader](src/readback.ts) compares normalized text and never renders provider HTML. Verification without an external ID requires a single complete match across all pages, up to 10 pages. A missing or ambiguous result requires review. The provider does not guarantee idempotent creation.

## Response handling and retries

The simulator operates entirely in memory with a reserved `.invalid` origin. Tests can pass a sequence of `expired`, `rate-limited`, `rejected`, `lost-reply` or `success` steps directly to its factory. Visitor input cannot select a failure mode. A deterministic digest yields a stable synthetic ID across restarts. The simulator detects changed content for the last 1,000 inserted keys in the same instance by comparing hashes. This cache does not persist or span workers.

An 8-second budget covers credentials, creation, any refresh, one authorized resubmission and readback. Requests are limited to 128 KiB. Successful reads are limited to 512 KiB per page and other successful replies to 64 KiB. Non-success response bodies are discarded. The adapter returns fixed error codes without provider messages, credentials or customer data.

- HTTP 401 permits one token rotation and one further submission. A second rejection stops delivery.
- HTTP 429 permits a scheduled retry. The client accepts delay seconds or an HTTP date in IMF-fixdate format. Invalid hints or delays beyond 24 hours stop automatic retries.
- HTTP 403 and validation errors are terminal. HTTP 409 needs reconciliation.
- A lost reply, timeout, unexpected success body or server error can follow a committed insert. The client marks the outcome uncertain and stops automatic retries. See [HTTP retry semantics](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2).

## Connection and token ownership

The [API](../../../apps/backend-api/src/odoo/connection.controller.ts) owns the encrypted provider settings and the identity and field checks. A credential manager chooses an exact approved HTTPS origin and a database. New operator-supplied hosts require an additional permission and the [server opt-in](../../../docs/technical/configuration.md#odoo). The API can issue tokens from a saved service login or verify an existing pair. It checks `/mega/v1/auth/me` and `/mega/v1/meta/models` without creating a CRM lead. A manual refresh requires paused delivery, a fresh staff proof and both test and credential permissions.

The live worker supplies `createOdooService` with the matching connection binding, trusted origin, database, `OdooTokenStore` and transport. The adapter requests JSON, rejects redirects, omits ambient credentials and passes a cancellation signal. Limit network egress independently to approved destinations. Keep staging and production delivery disabled until explicitly approved and verified with the provider.

The client sends the database and refresh token to `/mega/v1/auth/refresh` without a Bearer header. HTTP 200 must return a new `token` and `refresh_token`. The [database store](../../database/scripts/odoo-connection.ts) claims the current version before contacting the provider. Success advances the version and commits the encrypted pair and audit event together. A failed or interrupted rotation can quarantine the pair to prevent reuse of a potentially consumed token. Follow [recovery guidance](../../../docs/technical/operations.md#odoo-recovery). See [Bearer transport security](https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2).

## Checks

Run `corepack pnpm --filter @taskedin/odoo test`, `lint` and `typecheck` from the workspace. The build also checks types without emitting JavaScript. The tests use synthetic data and injected responses. See [integrations and jobs](../../../docs/technical/integrations-and-jobs.md) and [worker operation](../../../apps/background-worker/README.md) for persistence, queue ownership and rollout boundaries.
