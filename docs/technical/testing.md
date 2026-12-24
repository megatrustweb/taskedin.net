# Testing and quality checks

Verification is layered: fast source checks, package tests, database/integration checks, browser workflows, accessibility, performance, and deployment-boundary checks. A command's existence does not imply that it has passed for a particular commit. Review the recorded results before handover.

## Verification sequence

```mermaid
flowchart TD
    Reviewed[Reviewed change and version check] --> Source[Policy, format, lint and types]
    Source --> Unit[Domain tests and application builds]
    Unit --> Site[Public browser and accessibility tests]
    Unit --> Staff[Admin browser and permission tests]
    Site --> Candidate[Validated candidate]
    Staff --> Candidate
    Candidate --> Rehearse[Deployment and migration rehearsal]
    Candidate --> Perf[Separate performance measurements]
    Rehearse --> Results[Release review]
    Perf --> Results
```

Use the source revision and package versions for the entire test record. Describe any skipped service suites explicitly. See [versioning](versioning.md) and [release workflow](release-workflow.md).

## Baseline checks

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm repo:policy
corepack pnpm security:dependency-policy
corepack pnpm security:audit
corepack pnpm security:audit:all
corepack pnpm prisma:validate
corepack pnpm prisma:generate
corepack pnpm lint
corepack pnpm format:check
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

The production dependency audit checks production dependencies at high severity. Run `security:audit:all` after dependency changes to check all severities, including build, lint and test tools. The workspace pins Vite explicitly because Vitest resolves it as a peer. Check the resolved lockfile for duplicate versions, then verify a frozen install. The API uses `tsx` for startup and `tsc` for its build, so it does not require the Nest CLI.

`security:sbom` produces a dependency inventory. Keep generated output out of source unless a release process explicitly packages it. Publication policy checks the allowed tracked repository surface. Full formatting checks operate on the published checkout, so local private files must not become release inputs.

Use package filters for the smallest useful scope during development:

```sh
corepack pnpm --filter @taskedin/backend-api test
corepack pnpm --filter @taskedin/shared-types-validation typecheck
corepack pnpm --filter @taskedin/public-website test
```

The root test command includes infrastructure checks and workspace tests. Backend, public/Admin frontend, worker, database, shared validation, media, Odoo, and page-builder packages use Vitest where configured. API/worker/shared-package builds largely type-check; the two Next.js builds generate production output.

## Database and integration tests

Use a dedicated disposable database and isolated queue/storage namespace for tests that write data. Generate the client and apply migrations before running them. `composition:verify` inspects stored composition integrity; it does not replace service unit/integration tests.

Redis security integration suites require `REDIS_URL` in the test process environment. Point it at an isolated Redis instance. The root `.env` file alone does not enable these Vitest suites.

The Media package supplies an opt-in MinIO integration test:

```sh
corepack pnpm --filter @taskedin/media test:integration:minio
```

Configure its test storage environment according to the test file. Do not point it at a bucket containing retained CMS media. Integration and browser suites can create, edit, or remove records; they must not use staging/production CMS credentials or databases.

### Odoo and SMTP checks

Run the package tests for `@taskedin/odoo`, `@taskedin/background-worker`, `@taskedin/backend-api` and `@taskedin/shared-types-validation`. The adapter checks the CRM payload, response classification, interrupted requests, throttling and concurrent token rotation with injected responses. Include the Admin and public website tests when changing permissions, mapping controls or submission identity.

The [worker PostgreSQL suite](../../apps/background-worker/src/worker.integration.test.ts) runs only when `ODOO_QA_DATABASE_URL` points to its dedicated local schema. Follow the [worker isolation requirements](../../apps/background-worker/README.md) before running it. This suite uses an in-memory queue stub. Verify Redis dispatch separately.

For a full local check use an isolated migrated database, dedicated Redis namespace and synthetic data. Enable [local simulation](configuration.md#odoo) and save an authorized route. Run an Admin test, then submit a Contact request and a quote. Verify one log per intent, a stable receipt on replay, a conflict on changed input under the same key and a `SIM-` ID on successful processing. Verify a disabled route and historical logs stay excluded. Test a paused worker and resumption, stale versions, denied retries and cases marked for review. Keep the Admin fixture out of Forms exports. Report simulated results separately from provider acceptance.

Use injected provider responses for [connection tests](api-reference.md#odoo-api). Cover missing permissions, invalid proof, stale versions, withdrawn origins, malformed responses, missing CRM fields, a stale readiness check, binding changes and interrupted token rotation. Verify a worker cannot claim records for another mode or binding. Do not exercise an unapproved external account.

For SMTP, run the [provider tests](../../apps/backend-api/src/system-mail/smtp-provider.test.ts), [controller checks](../../apps/backend-api/src/system-mail/email.controller.test.ts), [isolated capture](../../apps/backend-api/src/system-mail/smtp-capture.test.ts) and [bilingual controls](../../apps/admin-dashboard/src/features/system/access/mail-settings.test.tsx). Use a temporary key, synthetic staff and a private local inbox. Check that passwords never return in profile reads or logs and that new credentials are required after endpoint or account changes. Verify disabled delivery, the active reset path, rejection, capture and the distinction between SMTP acceptance and inbox delivery.

## Browser suites

For the Public article navigation tests, prepare a fresh, disposable local PostgreSQL database named `taskedin_browser_test`. Set `DATABASE_URL` in the checkout's private `.env` to that loopback database with `?schema=public`. Use `APP_ENV=development`, an isolated Redis instance and `QUEUE_PREFIX=taskedin-browser`. Check that the shell does not override these values. Generate Prisma Client, migrate and seed this database as described in [local setup](local-development.md), then run this command once before starting the browser suites.

```sh
node --env-file=.env infrastructure/scripts/prepare-browser-article.mjs --disposable-fixture
```

The fixture adds bilingual headings to the seeded placeholder article so keyboard, mobile and script-free navigation can exercise the table of contents. It refuses a changed article or a different database. Keep the standard seed unchanged in other environments.

Login-heavy Admin workflow runs can use
`PLAYWRIGHT_ADMIN_LOGIN_PAUSE_MS=7000` with one browser worker to space automated
sign-ins within the default source limit of ten per minute. This optional harness
pause defaults to zero and accepts at most ten seconds. Dedicated login-abuse
tests exercise the security defaults directly; application limits are unchanged.

Install browser binaries in the test environment before first use:

```sh
corepack pnpm exec playwright install
```

The base [Playwright configuration](../../playwright.config.ts) loads one repository `.env` file when required: a linked worktree's local file takes precedence, with the main checkout used only when the local file is absent. Browser aliases, including the popup and Custom Code configurations, share this selection. Configure the selected file for the dedicated test resources described above; sequential environment-file preloads can override the intended target. The configuration starts API, public, and Admin servers on default test ports `4100`, `3100`, and `3101`. Override these through `PLAYWRIGHT_BACKEND_PORT`, `PLAYWRIGHT_PUBLIC_PORT`, and `PLAYWRIGHT_ADMIN_PORT`. `PLAYWRIGHT_REUSE_EXISTING_SERVER=true` is appropriate only when the running processes and their data are deliberately the test environment.

| Command                                    | Coverage focus                                                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `corepack pnpm test:e2e:public`            | Appearance and public Home/About/Features/detail/navigation/Pricing/Blog/Onboarding/FAQ/Contact/Policy/popup behavior      |
| `corepack pnpm test:e2e:public:navigation` | Public navigation behavior/performance regression checks                                                                   |
| `corepack pnpm test:e2e:admin`             | Page-builder routes/composition, editor safety, auth/session, login protection, appearance, popups/leads, and localization |
| `corepack pnpm test:e2e:app-download`      | QR/download behavior and accounting                                                                                        |
| `corepack pnpm test:e2e:custom-code`       | Isolated Custom Code behavior across Chromium, Firefox, and WebKit                                                         |
| `corepack pnpm test:a11y:public`           | Public appearance and content-page accessibility checks                                                                    |
| `corepack pnpm test:a11y:admin`            | Admin localization/accessibility                                                                                           |

Popup suites use their own serial configuration because they share campaign state. Custom Code suites use their separate serial multi-browser configuration and a production public build. Preserve those isolation boundaries when adding tests. Browser screenshots, traces, videos, HTML reports, and temporary records are generated output and must stay private/ignored.

Admin fixtures that intercept browser requests use the shared [page fixture](../../tests/e2e/helpers/admin-test.ts). It removes page routes after the test and its existing cleanup hooks finish, before the page/context is disposed. Playwright's `unrouteAll({ behavior: "ignoreErrors" })` owns errors from callbacks completing after that removal boundary. Test-body failures and errors from the cleanup API still propagate. API-only tests retain their existing resource use because this fixture runs only when a page is requested.

After building the applications, run `corepack pnpm exec playwright test --config=playwright.motion.config.ts` to check Falling Rays canvas timing against a production frontend build with one browser worker. The API uses isolated test services. Run the regular development browser suites separately so changes to mutable fixtures appear immediately.

Start each Public and Admin suite from a known test dataset. Use disposable PostgreSQL and Redis instances. Keep credentials, traces and screenshots in private test storage. To display failure details as tests finish, set `PLAYWRIGHT_LIST_PRINT_FAILURES_INLINE=true`.

## UI acceptance

Check Arabic and English at compact `<600`, medium `600–839`, expanded `840–1199`, large `1200–1599`, and extra-large `>=1600` widths. Include keyboard-only operation, visible focus, dialog focus return, reduced motion, zoom, long text, locale switching, missing content/media, API failure, and no-JavaScript initial rendering where supported.

For composition changes, verify Template replace/append, content edits preserving mode, structural edits setting `CUSTOM`, stale-version rejection, preview/publish, and existing Page independence from default changes. For routing, cover default-language prefix rules, parent reachability, locale-aware redirects, metadata, and sitemap output.

Security-sensitive changes need focused auth/RBAC, grant/dependency, reset, rate-limit, rich-text, upload, CAPTCHA, and sandbox coverage. A broad browser smoke test does not establish those properties by itself.

## Performance

Collection streaming remains disabled. An earlier isolated production Next.js 16.3.8 fixture
with the nonce CSP and a 1500ms delayed lower collection rendered its
eighteen sections with JavaScript, but seventeen remained hidden without it even
after the response completed. Faster Hero delivery does not satisfy the no-JS
visibility contract. The opt-in `public-home-streaming.spec.ts` records this
rejection against `PUBLIC_STREAMING_FIXTURE_URL`; normal CMS coverage continues
to verify complete SSR. The experiment is separate from the shipping Home page.

Run `corepack pnpm exec playwright test --config=playwright.streaming.config.ts`
to recreate the production fixture under ignored `tmp/`, without CMS services or
database credentials. It uses the installed public app dependencies and the exact
shared CSP helper. `PUBLIC_STREAMING_FIXTURE_PORT` optionally replaces port 3300.
The no-JS test deliberately verifies the rejection evidence; revisit that decision
when upgrading Next rather than enabling collection streaming automatically.

HTTP timing samples declare server and browser cache state independently. The default is
`uncontrolled`; sample number 1 does not establish a cold cache. Set
`PUBLIC_PERFORMANCE_SERVER_CACHE_STATE` to `cold-process`, `post-deploy-warmed`,
`post-invalidation-cold`, `post-invalidation-warmed`, `previously-unseen-path`,
`steady-warm`, or `uncontrolled`, and `PUBLIC_PERFORMANCE_BROWSER_CACHE_STATE` to
`cold`, `warm`, or `uncontrolled`. These declarations require independently recorded
setup evidence; the timing command never clears application, database, or security state.
`PUBLIC_PERFORMANCE_EXPECTED_RELEASE_SHA`, `PUBLIC_PERFORMANCE_WARMUP_RUN_ID`, and
`PUBLIC_PERFORMANCE_WARMUP_OUTCOME` (`warmed`, `degraded`, `not-run`, or
`uncontrolled`) attach comparison provenance. A declared SHA is not proof of the running
release; an observed `x-taskedin-release-sha` is recorded separately when available.

Timing distinguishes headers, the first body byte, and the first decoded Home Hero HTML
marker, including gzip/Brotli responses. None establishes browser paint or LCP. Requests
have a 15-second total deadline. Use at least ten HTTP samples per cache cohort and five
sequential Lighthouse runs per route/device; report median, p75, and failures, retaining
the cold-process and unseen-path results separately. A cold browser with a warmed server
is the main new-visitor Lighthouse cohort. Record process lifetime, Data Cache preparation,
build identity, and warm-up outcome alongside the reports.

Compare builds with the same Lighthouse release, Chrome version, route, content and campaign state. The mobile configuration keeps browser-applied throttling and collects a longer trace for animated pages. Report missing Total Blocking Time as a failed measurement if the CPU quiet window is unavailable. Never substitute zero. Keep simulated runs separate from observed metrics.

```sh
corepack pnpm measure:performance:public
corepack pnpm test:performance:public
```

The timing command measures representative public routes against `PUBLIC_PERFORMANCE_BASE_URL`. Before running Lighthouse, build the public application and start it in production mode against isolated test data. The audit script targets that running instance and measures Home, About, Pricing, Onboarding, a Feature detail, and a Blog post. `PUBLIC_HOME_URL`, `PUBLIC_ABOUT_URL`, `PUBLIC_PRICING_URL`, `PUBLIC_ONBOARDING_URL`, `PUBLIC_FEATURE_DETAIL_URL`, and `PUBLIC_BLOG_POST_URL` select available content URLs. Confirm that those routes exist in the selected test content.

Current script budgets are LCP at most 2500ms, CLS at most 0.1, TBT at most 200ms, document transfer at most 153600 bytes, and script transfer at most 204800 bytes. Inspect per-route reports and actual failure reasons; a successful build is not evidence that these budgets pass. Use production serving conditions and consistent device/network assumptions for comparisons.

## Self-hosted checks and release gates

Invalidation tests exercise both locale paths, descendants, unpublish, collection
owners, embedded bootstrap dependencies, explicit global reasons, signature/time
validation, oversized/arbitrary input rejection, disabled configuration, and
delivery after successful domain/audit completion. Failures leave successful CMS
mutations intact. Run mutation freshness checks against a disposable test database,
including old-path 404, nonce uniqueness, and no-store HTML in production serving.

Warm-up tests cover purpose/locale manifests, reserved paths, ordering and size
bounds, complete body reads, timeouts, redirects, and a process-wide limit of two
concurrent app reads. Linux controller tests verify readiness before warm-up,
durable deployment success, and degraded warming without rollback. Readiness
alone is not performance evidence; record the matching warm-up outcome separately.

For gateway style-cache changes, pair source tests with an isolated Nginx
configuration check and HTTPS delivery smoke: an existing hashed CSS file returns
immutable on 200 and 304, a missing hashed file receives no long-lived policy, and
unhashed names keep the ordinary no-store policy. A CSS content change must produce
a different content-hashed filename. Stop temporary verification containers afterward.

```sh
corepack pnpm self-hosted:test
corepack pnpm self-hosted:cd:test
corepack pnpm self-hosted:config
corepack pnpm self-hosted:verify:delivery
```

The configuration check requires the appropriate environment variables and validates Compose without printing expanded secrets. Delivery checks require their configured target. `test:infrastructure` runs the Node infrastructure suites. `self-hosted:cd:test` runs Python unittest discovery under `infrastructure/self-hosted/cd/tests`; its POSIX lock/filesystem coverage must run on Linux. Infrastructure tests cover gateway/security and operational behavior; release-controller tests additionally exercise hostile archives, immutable image identity, stale candidates, migration/readiness failure, and serialization. See the [controller verification guide](../../infrastructure/self-hosted/cd/README.md).

Record the revision, environment, passed checks, failures and skipped prerequisites for [release review](release-workflow.md).
