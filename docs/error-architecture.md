# Error Architecture

Error handling is split into normalization and presentation. Backend envelopes may
carry structured data for code decisions, but UI surfaces render only safe,
context-specific copy.

`resolveAppError` is the canonical presentation boundary. It selects stable copy
from the error-code registry, status classification, and a narrow set of known
framework messages. `resolveErrorMessage` is the compatibility adapter for old
string-only UI state and delegates to that same resolver. The former
`extractErrorMessage` helper has been removed from production because flattening
arbitrary response objects is not a safe presentation contract.

## Login Screens

Customer login screens must not display backend environment URLs, `admin_url`,
`localhost`, API hostnames, cookie names, Redis prefixes, stack traces, serializer
context, arbitrary backend context, raw Axios messages, or full backend response
objects.

Controlled messages:

- platform-login-required: `Platform administrators sign in through the Scholaroscope control plane.`
- invalid credentials: `Email or password is incorrect.`
- network/service failure: `Scholaroscope could not be reached. Try again.`

The platform console action destination comes from `NEXT_PUBLIC_PLATFORM_APP_URL`.
If a backend compatibility payload still contains `admin_url`, rendering ignores it.

## Field Errors

Field error extraction is allowlisted. Known customer-safe fields may be rendered
with friendly labels; arbitrary backend context keys are dropped. Field strings
are screened for exception, SQL, HTML, path, URL, token, and cookie patterns
before display.

Do not iterate through every backend object key and humanize it as validation copy.

## Suppressed content

Unknown `detail`, `message`, array, or nested object values never become product
copy merely because the server returned them. Stack traces, exception names,
database text, filesystem paths, internal URLs and hosts, HTML, bearer values,
cookies, and serialized objects resolve to stable domain/status fallback copy.
Support codes use only the dedicated structured field and a bounded character
set. CBC errors no longer expose backend diagnostic payloads in the rendered UI.

## Tests

Keep tests proving `admin_url`, `localhost`, arbitrary context keys, and raw
technical transport messages do not reach auth presentation.

`npm run check:security-presentation` rejects the retired helper and obvious raw
response rendering. `npm run check:errors` retains the domain-copy guardrails.
Regression tests cover SQL, stacks, paths, HTML, tokens/cookies, nested values,
authorization, network failure, and allowlisted validation fields.

## Transport and mutation boundaries

Missing HTTP status is not a network classification. Network errors require a
recognized fetch/Axios transport signal; cancellations have their own
non-retryable presentation, and unexpected client exceptions remain unknown
client failures. Validation, permission and server responses keep their status,
structured code, context and allowlisted field errors through academic hooks.

A connectivity failure does not prove whether a write reached the server.
Recovery copy tells the user to confirm current state before retrying. Academic
mutation hooks treat the authoritative mutation response as the commit boundary:
cache invalidation or follow-up navigation failure is reported as a refresh
problem and cannot turn a completed write into a failed mutation.

Attendance distinguishes definitive stale-revision rejection from an ambiguous
outcome. Connectivity failure, timeout, throttling and 5xx responses remain
ambiguous because none proves that the database transaction did not commit. A
stale rejection refreshes and three-way reconciles the protected draft. An
ambiguous outcome retains the exact durable operation for a manual same-content
retry. Receipt replays are never rendered as latest resource truth; the hook
refreshes live session detail before applying state.
