# Gateway performance logging

The self-hosted gateway writes bounded performance metadata to
`/var/log/nginx/taskedin-staging-performance.log` as newline-delimited JSON.
This is separate from the existing safe access log, whose format stays unchanged.
Install the generated gateway configuration through the host operations procedure;
application image delivery does not install it.

## Trace a slow request

```mermaid
flowchart TD
    Slow[Slow interaction] --> ID[Match request ID, route and timestamp]
    ID --> Edge[Read gateway duration]
    Edge --> Origin{Upstream time dominates?}
    Origin -->|Yes| App[Inspect application and database timing]
    Origin -->|No| Network[Inspect transfer and gateway limits]
    Slow --> Client[Measure browser paint separately]
```

Compare requests of the same response type and cache state. Browser paint includes work after the server sends its response. Follow [performance testing](testing.md#performance) for the browser measurements.

## Recorded fields

Each version 1 record contains a timestamp, gateway-generated request ID, fixed
`public`/`admin`/`default` site dimension, allowlisted method, path without query,
status, body bytes, response type, and boolean RSC and prefetch dimensions. Header
dimensions are descriptive, caller-spoofable hints, never authorization or cache
policy inputs. The response type distinguishes document, RSC, JSON, asset and other
responses. It cannot distinguish a human visitor from a diagnostic tool or bot.
The timestamp is the logging/completion time, rather than the request's arrival.

Timing fields are seconds:

| Field                       | Measurement                                                    |
| --------------------------- | -------------------------------------------------------------- |
| `request_seconds`           | Nginx HTTP request handling through completion or cancellation |
| `upstream_connect_seconds`  | Connecting to the proxied application                          |
| `upstream_header_seconds`   | Waiting for upstream response headers                          |
| `upstream_response_seconds` | Receiving the upstream response                                |
| `upstream_status`           | Status returned by each upstream attempt                       |

Requests without an upstream have empty or `-` upstream values. Retries and internal
redirects can produce lists. Missing durations remain unavailable, not zero.
Request time is not browser LCP or page-load time, excludes work before Nginx
receives the HTTP request, and can include client transfer/backpressure. Upstream
time is not an exact isolated CPU duration. The API's existing `Server-Timing`
header additionally measures its interceptor scope; it does not trace every guard,
database query, or internal Next-to-API request.

`X-Request-ID` lets an operator match a browser Network entry to its log record.
Nginx generates the ID, overwrites the incoming header before proxying, and hides
an upstream ID before returning its own. Never treat an ID supplied in a client
header as trusted correlation evidence.

The performance log excludes IP addresses, user agents, query strings, cookies,
Authorization, referrers, request/response bodies, and raw request lines. Existing
`access_log off` locations keep disabling both logs, including app-download
tracking and internal revalidation/warm-up endpoints. Existing unsafe Nginx error
diagnostics remain suppressed; this change does not enable raw error logging.

## Summarize retained measurements

Read the private JSON log through an authorized host operation, then pipe the
selected records to:

```sh
node infrastructure/scripts/summarize-gateway-performance.mjs --site public --since 2026-10-22T00:00:00Z --until 2026-10-23T00:00:00Z
```

Input is NDJSON on stdin. `--site` accepts `public` (default), `admin`, `default`, or
`all`. Optional `--path /` selects one exact path. Time filters require an explicit
timezone and include both endpoints. Stream the relevant rotated files once each;
the summarizer does not deduplicate records or retrieve logs automatically.

Output reports milliseconds, mean, median, nearest-rank p75/p95, maximum, and the
slowest request's safe metadata. The `documents` cohort contains successful GET
HTML requests with neither RSC nor prefetch hints. All selected requests and
status counts remain visible separately, so assets and cancellations do not
silently become successful document measurements. Empty cohorts have null timing
values. Upstream retry durations are summed only when every supplied attempt has
a valid numeric duration. Input is limited to 64 MiB, 200,000 records and 32 KiB
per line; narrow the period for larger logs.

These measurements start when the configuration is installed. They cannot recover
durations absent from older access logs. They do not collect browser paint times,
device performance, analytics identities, or real-user measurements. Browser-side
performance collection requires its own bounded transport and privacy design.

## Installation and verification

Retain the active configuration and its SHA-256, review the generated diff, and
validate the candidate with Nginx before replacing the active file. Serialize host
changes against deployment, run `nginx -t` after installation, then gracefully
reload. Roll back and revalidate if delivery or log checks fail. Verify:

- Public, Admin, redirects, missing paths and hashed assets retain their policies.
- An ordinary document returns a generated 32-hex request ID that matches its log.
- A caller-supplied ID cannot override the response or upstream correlation ID.
- Status, upstream durations, site and RSC/prefetch dimensions are recorded.
- Sensitive-location exclusions and query/body/header redaction still hold.
- Host log rotation covers the new file and uses the approved retention policy.
- The log file is readable only by its owner and the approved operator group
  (`0640`); validate permissions again after rotation.

Run the existing gateway suites together with the focused tests:

```sh
node --test infrastructure/self-hosted/gateway-observability.test.mjs infrastructure/scripts/summarize-gateway-performance.test.mjs
```

Retain online evidence privately, outside source and release artifacts.
