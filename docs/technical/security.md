# Security boundaries

The system separates anonymous published reads and submissions from staff authoring. PostgreSQL stores confidential staff and submission data; public endpoints expose deliberate projections. Hosting and gateway rules are part of the boundary, especially because Next.js forwards same-origin browser API traffic.

```mermaid
flowchart TD
    Browser[Staff request] --> Proof[Verify session signature and expiry]
    Proof --> User[Reload account, role and session state]
    User --> Permission{Permission granted?}
    Permission -->|No| Deny[Deny access]
    Permission -->|Yes| Policy[Check target and operation policy]
    Policy --> Extra[Apply required origin or factor checks]
    Extra --> Result[Return permitted data or apply mutation]
```

See [staff access](administration.md) for grant rules and [staff security and email](system-security-mail.md) for password recovery, authenticator setup and session review.

## Staff authentication

Passwords use Argon2 hashes. Login requires an active staff record and issues a signed session with an expiry, unique session ID, and account session version. Browser sessions use the `taskedin_admin_session` cookie with `HttpOnly`, `SameSite=Strict`, and path `/api/v1`; `Secure` is enabled when `NODE_ENV=production`. Remember-me changes persistence and duration within configured bounds. Login does not return the token in a browser-readable JSON field.

Every protected API request verifies the signature and expiry, reloads the staff record and Role permissions, checks active status and session version, and checks revocation. Authorization can change without waiting for a token's nominal expiry. Logout revokes the current session ID and clears the cookie. Cookie-based logout also requires the configured trusted Admin Origin. Bearer authentication is supported by the guard but does not turn the cookie login response into a token issuance API.

Password-reset tokens are hashed server-side, expire, and are single use. Password changes/reset invalidate earlier session versions. Source/account limits and generic reset responses reduce abuse and account disclosure. Disabled mail never exposes a reset token. See [security and email](system-security-mail.md) for delivery, sessions and MFA. Never include reset tokens, password hashes, session cookies, or authorization headers in shared logs.

## Authorization

Global permission guards enforce explicit endpoint requirements. Single-role staff assignments and the shared permission catalogue define effective access. Role assignment, permission grants, system-role mutation, Super Admin status changes, and last-active-Super-Admin protection also run domain checks. A client-side hidden menu or disabled button is not an authorization control.

Optimistic versions protect concurrent edits. Composition and sensitive staff/Role operations use transaction-level checks. Audit entries capture significant content, lifecycle, and integration retry actions; audit metadata must remain bounded and safe to display.

## Integration credentials

Provider changes require the relevant [staff permissions](administration.md#authorization-model), trusted Admin origin checks, current credentials and a second factor when enrolled. The API compares the profile version and writes an audit event in the update transaction. It accepts secrets as write-only values. Keep request bodies, SMTP replies, access and refresh tokens and decrypted profiles out of shared diagnostics.

[Provider profiles](database.md#integration-profiles) use AES-256-GCM with the provider ID and version as authenticated data. Keep `INTEGRATION_ENCRYPTION_KEY` private and specific to the environment. Protect database backups and the key separately. A restored database may contain old credentials or pending work. Isolate it from outbound services until bindings, renewal state and delivery switches have been verified.

The server controls [approved hosts and origins](configuration.md#odoo). The API pins validated addresses for managed SMTP connections. Odoo accepts exact HTTPS origins and rejects redirects. Adding an origin through Admin requires explicit server opt-in, credential management, activation permission and fresh staff verification. The API and worker resolve an operator-defined domain before each request, reject mixed or restricted answers and pin the public address while verifying the original TLS hostname. Apply outbound network restrictions independently. Connection checks, token actions and an authorized synthetic trial can reach a provider while automatic delivery is paused. The trial can create one external record per operator request ID. Test email goes only to the reverified staff account.

## Input and content

The API globally rejects unknown request fields and validates DTO types. Shared schemas validate structured content/configuration, media references, managed destinations, presentation presets, and publication compatibility. Safe validation errors report field paths/codes without echoing submitted content. Unexpected errors return a generic server response.

Standard Blocks accept structured allowlisted fields. Rich descriptions and policy documents use separate formatting policies; legal rich text is parser-sanitized at write and render boundaries. Managed title highlights and rotation markers are parsed as text conventions. URL sanitizers reject unsafe external/internal/canonical destinations; new-tab links receive appropriate isolation attributes.

Media uploads enforce type/size policies, selected file signatures, SVG active-content checks, safe storage keys, private temporary files, and cleanup. These are application checks, not a claim of general malware scanning or full validation of every binary format. See [Media](media.md).

## Custom Code sandbox

The existing Custom Code Block has explicit size/schema/policy checks and isolated rendering. HTML rejects active elements, forms, inline event handlers, unsafe URLs, duplicate attributes, SVG, and embedded frames. CSS rejects executable/fetch constructs; JavaScript cannot use dynamic imports. Render-time validation returns safe empty content when policy fails.

The document is served in an iframe with a dedicated CSP and `sandbox allow-scripts`, without same-origin privileges. Its default network policy is deny-all; external connections, forms, child frames, objects, and workers are blocked. Permitted image/media sources are constrained. Author JavaScript runs only when enabled under the dedicated contract. The message bridge uses versioned bounded messages and an instance token for size/readiness/diagnostics. Parent code must verify the sender, token, and schema before consuming messages. Never render Custom Code directly inside the public or Admin DOM.

Source: [policy](../../packages/cms-page-builder-engine/src/custom-code-policy.ts), [document builder](../../packages/cms-page-builder-engine/src/custom-code-document.ts), and [public route handlers](../../apps/public-website/src/app).

## HTTP, rate limits, and deployed state

The API uses Helmet, an exact configured CORS origin list, and credentialed requests. Frontends establish nonce-based document CSP and additional browser security headers. Keep public/Admin origins explicit and avoid permissive proxy forwarding. `TRUST_PROXY_HOPS=1` is appropriate only when untrusted clients cannot bypass the one controlled gateway and inject trusted source information.

For protected previews, `ADMIN_SITE_URL` and `PUBLIC_SITE_URL` define the origin pair. Only `/admin-preview` accepts the Admin ancestor. In local, development and test environments, a same-host HTTP pair on distinct explicit ports can also be opened through `localhost`, `127.0.0.1` or `[::1]` on the matching port. Each response selects one pair. The policy never reflects an arbitrary Host value. Staging and production retain the configured HTTPS origins.

Custom Code in the editor runs inside an opaque sandbox. Its `srcDoc` inherits the preview document policy, so the document builder uses the request nonce supplied by the public proxy. The separate instance token identifies messages only. Missing nonce or invalid source prevents rendering. The editor still requires an explicit Run action before including enabled author JavaScript.

Login protection, reset protection, session revocation, and global throttling use Redis in deployed environments. Missing shared protection is a startup/configuration failure rather than a silent deployed memory fallback. Public forms and app-download endpoints have separate ceilings. Gateway caller-aware limits complement aggregate backend app-download limits.

Health endpoints reveal only bounded status. Swagger is disabled in deployed environments. Database, Redis, capture mail, host environment files, backup archives, and container control remain private. The application runtime does not receive Docker socket access.

## Release and dependency trust

Dependency versions and overrides live in the lockfile and root package manifest. The repository includes dependency policy, production vulnerability audit, SBOM generation, and publication-policy checks. Review new dependencies and external assets with their license and runtime implications. A passing audit is one quality gate, not proof of the absence of vulnerabilities.

Limit repository write access to trusted maintainers. Review changes to source, dependencies, migrations and deployment scripts before building a release. Keep server credentials with the host administrator. See [Release workflow](release-workflow.md).

Keep credentials, environment files, uploads, logs, backups, generated artifacts, and confidential operational records outside committed source and delivery bundles. Use the configured private secret stores and rotate compromised values through an authorized operational process.
