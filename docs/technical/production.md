# Production handover

[Developer guides](index.md) · [Runtime commands](production-runtime.md) · [Configuration](configuration.md) · [Release process](release-workflow.md)

This runbook covers the company-managed deployment. The source snapshot contains application code, migrations, runtime definitions and development fixtures. IT supplies the production gateways, data services, credentials, approved content and release decision. Keep the integration environment and its automation separate.

| Public site            | Staff dashboard              | Public API base               |
| ---------------------- | ---------------------------- | ----------------------------- |
| `https://taskedin.net` | `https://admin.taskedin.net` | `https://taskedin.net/api/v1` |

```mermaid
flowchart TD
    Source[Reviewed source snapshot] --> Images[Build and record image digests]
    Images --> Stage[Rehearse migrations and checks on an isolated copy]
    Stage --> Ready{Content and recovery verified?}
    Ready -->|No| Hold[Retain current service]
    Ready -->|Yes| Freeze[Pause writers and capture final recovery point]
    Freeze --> Apply[Apply migrations and start candidate]
    Apply --> Check{Private smoke tests pass?}
    Check -->|Yes| Route[Switch traffic and verify both domains]
    Check -->|No| Recover[Evaluate schema compatibility and recover]
    Route --> Observe[Monitor errors and reconcile submissions]
```

## 1. Establish the release and recovery point

- Record the company commit, Git tree identity, [application versions](versioning.md), image digests, reviewed migration list and target environment. A snapshot may have a different commit ID from the validated integration revision. Compare the file tree and account for any deliberate packaging differences.
- Identify which database and object store the current public and Admin requests actually reach. Compare a published page and a public asset against that source. Record the existing gateway routes, certificates, DNS records and rollback destinations. A shared site name does not prove the two deployments share a database.
- Assign a release operator, a database recovery owner and an acceptance owner. Agree how much data loss and downtime are tolerable. Keep the previous application images and infrastructure configuration available.
- Restore a recent, matched database and media backup into an **isolated** environment. Preserve object keys, metadata, applicable encryption keys and file checksums. Disable external email, CRM activity and analytics in the rehearsal. Exercise the pending migrations and the previous application's ability to run against the resulting schema.
- Confirm that scheduled backups actually run and that an independently stored copy can be recovered. Investigate storage errors, unexpected restarts or database crash recovery before cutover. Review [backup evidence](system-operations.md#backup-evidence) separately from the restore test.

### Choose a data path

**For 1.1.0**, use the [upgrade checklist](upgrade-1.1.md) and the [one-time content release](content-release.md). Rehearse the replacement with the private package on a copy of the target. Keep policy pages published, exclude test pages, review grants and retain destination staff, submissions and operational history. Never place the private package or its media in the source tree.

| Starting point                             | Operator action                                                                                                                                                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing production installation           | Preserve staff, roles, CMS, forms and uploaded files. Rehearse migrations on a copy. Record new writes since the copy and reconcile them before switching.                                                                                                       |
| First deployment with existing CMS content | Obtain a reviewed source dataset and matching media through a protected transfer. Verify the allowed content, staff access, roles, API permissions, locale routes, links, storage references and publication states before connecting traffic.                   |
| Empty database and bucket                  | Schema migrations alone leave the site without its managed content and initial access. Arrange a reviewed initialization package covering required catalogues, roles, staff, settings, pages and media. Confirm access and restore capability before activation. |

The development seed contains sample content and test identities. Keep it off production. The [content synchronization tool](content-synchronization.md#scope) covers a subset of CMS records. It excludes staff and site settings, and its apply path writes local media. It cannot perform a complete production migration to an object store. Plan a separate transfer for missing records and objects, including a reconciliation by media ID, key, size and digest. Preserve the source until acceptance.

## 2. Prepare the target

Use the [production runtime](production-runtime.md) with private configuration supplied by the host. Review the [environment profiles](configuration.md#environment-profiles) before building bundles. Never reuse a staging controller, signing secret, database, Redis namespace or storage identity for production.

| Owner          | Required preparation                                                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Host           | Private database and Redis endpoints, dedicated runtime identities, resource limits, time synchronization, service restart policy, log retention, alerts and disk headroom for image rollback and backups.                                                                                       |
| Application    | `APP_ENV=production`, `NODE_ENV=production`, explicit trusted dashboard origin, public origin, server-only API base, exact allowed origins and separate session and reset secrets. Retain the MFA key associated with enrolled accounts.                                                         |
| Media          | Provision S3-compatible storage with scoped write access for the API, an approved public-read path and object recovery. Confirm existing local records have been transferred and reconciled. A provider switch alone leaves old keys and metadata unchanged.                                     |
| Access         | Validate a named staff administrator and least-privilege editorial role. Retire test access through reviewed administration procedures. Verify the recovery channel before requiring MFA.                                                                                                        |
| Delivery       | Configure verified SMTP and review notification recipients when account email is needed. Keep Odoo sync and simulation disabled. The API stores submissions independently. Enable the [live connector](integrations-and-jobs.md#odoo-delivery) only through a separately approved configuration. |
| Public content | Confirm both languages, company profile, media rights, policy text, prices, external destinations and any approved analytics or Turnstile configuration with the content owner.                                                                                                                  |

## Gateway routing

Terminate TLS for each approved hostname and forward only to the corresponding internal service. Validate the certificate chain, hostname and renewal process. Redirect plain HTTP permanently to HTTPS. Redirect approved aliases such as `www` to the canonical public origin while preserving path and query. Apply [HSTS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security) after verifying the affected hostnames.

```mermaid
flowchart LR
    Public[Public host] --> Edge[HTTPS gateway]
    Admin[Admin host] --> Edge
    Edge -->|Public documents| Web[Public Next.js]
    Edge -->|Staff documents| Staff[Admin Next.js]
    Edge -->|API routes| API[NestJS]
    Edge -->|Media reads| Delivery[Public media delivery]
    Web -->|Private API base| API
    API -->|Authenticated writes| Objects[(Object store)]
    Delivery -->|Approved objects| Objects
```

Apply specific route rules before the catch-all document handler on **both hosts**.

| Incoming route                                                                  | Expected behavior                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/v1` and `/api/v1/*`                                                       | Forward to the API with the complete path, method, body, query, browser origin and required cookie headers. Preserve JSON status codes. Scope upload size and connection limits to the upload endpoint.                                                                                                                      |
| `/uploads/*`                                                                    | Serve the matching approved object through the configured delivery path. Preserve content type and byte ranges. For an API-backed local origin retain exactly one `/uploads/` prefix. For object storage resolve [managed aliases](media.md#filename-changes-and-existing-links) first, then map to the original object key. |
| `/_next/static/*` and document routes                                           | Select the Next.js application by host. Keep hashed assets separate from dynamic HTML, session, preview and form responses.                                                                                                                                                                                                  |
| `/robots.txt` and `/sitemap.xml`                                                | Use the matching application's handlers. Public files use the production hostname. Admin should disallow crawling and expose an empty sitemap. Keep staging crawler overrides off the public site.                                                                                                                           |
| `/api/internal/public-revalidate` and `/api/v1/internal/public-warmup-manifest` | Deny external access on both hosts. Allow only the designed internal service calls.                                                                                                                                                                                                                                          |
| Interactive API documentation and `/api/v1/public/app-download/*`               | Keep direct external requests blocked. Route the public download experience through the caller-limited website routes.                                                                                                                                                                                                       |

Rebuild trusted forwarding headers at the controlled gateway. Set `TRUST_PROXY_HOPS` to match the actual trust boundary. The API accepts zero or one. Verify which proxy supplies the client address before relying on caller limits. Inspect [the staging gateway](../../infrastructure/self-hosted/gateway-config.mjs) for the application's route boundaries. Its hostnames, storage path, crawler restrictions and service topology are staging-specific.

For Apache, check the public prefix and upstream path together in [ProxyPass](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html#proxypass). For Nginx, check whether [proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) replaces the matched URI. A working homepage alone says nothing about asset requests or administrative writes.

## 3. Activate and verify

1. Enter the agreed change window. Stop new writes at the appropriate service or gateway boundary and drain background work. The dashboard's maintenance notice leaves the API available. Capture the final paired recovery point and record any submissions that must be reconciled.
2. Follow the [runtime commands](production-runtime.md). Apply the reviewed pending migrations once. For the 1.1.0 transfer, recheck the destination and apply the approved data plan while writers remain paused. Stop on error. Start the candidate on its private listeners and compare the running image identities with the approved release.
3. Verify readiness and test both HTTPS virtual hosts before moving general traffic. Use a trusted route to the candidate that retains the real hostname and certificate validation.
4. In [General → Site](general-settings.md#core-addresses), verify the three addresses at the top of this guide. Save with authorized access when required. Read back the stored values. Verify the public bootstrap and rendered metadata after cache refresh.
5. Switch the approved gateway or DNS destination. Repeat the checks below through normal resolution. Resume writes after acceptance. Keep the previous origin protected while old DNS answers can still be used.
6. Monitor response times, 4xx and 5xx rates, missing media, readiness, login failures, inbound submissions, storage, queue state and the next scheduled backup. Use [System operations](system-operations.md) and gateway request IDs to distinguish a routing issue from an application error.

### Acceptance checks

| Surface          | Evidence to retain privately                                                                                                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public and Admin | HTTPS chain and redirects, correct application on each hostname, no unexpected development origin in HTML or browser requests, HTTP 200 from `/api/v1/health/ready`.                                                                                                        |
| Content          | Home, Pricing, one feature and one article in both languages, locale switching, published parent routes, a real missing page returning 404 and correct redirects.                                                                                                           |
| Discovery        | Canonical and alternate URLs, Open Graph, structured data, sitemap locations and robots reference use the production origin. Public indexability matches approved settings.                                                                                                 |
| Staff            | Verify sign-in and sign-out, role restrictions, authorized settings save and readback, conflict handling and protected preview. Rehearse mutation tests with controlled fixtures before cutover.                                                                            |
| Media            | Test a real image and PDF through both hosts. Check the original and renamed links, a responsive image from `/_next/image`, MIME type and file integrity. Test a representative video range if applicable. Validate the upload and editing cycle on the isolated candidate. |
| Forms            | Verify authorized synthetic contact and quote submissions and separate popup records. Check deduplication and notification outcomes without contacting real visitors.                                                                                                       |
| Quality          | Retain bilingual accessibility results and mobile and desktop performance reports for Home, Pricing, one feature and one article. Follow [testing](testing.md).                                                                                                             |

## Recovery decision

If a required check fails, keep the previous service available and pause new writes while the release operator assesses the failure.

- **Gateway-only regression.** Restore the reviewed route or DNS configuration. Verify both origins during propagation and check that clients reach one authoritative writer.
- **Application regression with compatible schema.** Return to the recorded previous image set and configuration. Repeat health, staff, media and submission checks.
- **Incompatible migration or inconsistent data.** Preserve the current state and any new writes. Choose a reviewed forward fix or restore the paired database and matching object versions into separate targets. Reconcile newer submissions and edits before reconnecting clients. Returning to older images alone cannot undo data changes.

Record the final source revision, image identities, schema state, verification results, recovery point and outstanding exceptions. Keep credentials, raw logs, personal data and backup archives outside the repository.
