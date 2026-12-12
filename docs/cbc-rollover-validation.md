# CBC rollover review validation â€” 2026-12-10

Four-requirement follow-up: final focused frontend validation passed all 43
tests, including the partial-regeneration preview/confirmation flow and explicit
term ambiguity. TypeScript and scoped ESLint passed. The isolated normal-install
build worktree completed a production Turbopack build. These checks ran serially
with explicit timeouts. The prior aggregate architecture failures below were
not rerun in this follow-up. No new migration is needed; retain backend
`schemes.0006` before the paired frontend. Both original Phase 3 workspaces
remain untouched.

Package 5 continuation: 41 focused scheme tests passed; TypeScript and scoped
ESLint passed. Production Turbopack build passed in the existing isolated
`scholaroscope-frontend-cbc-package5-build` worktree with normal dependencies.
The architecture aggregate still fails at existing error-copy violations and
expired baselines; none were extended. Original Phase 3 checkouts were untouched.

Adaptive schemes now expose reviewed content ordering, lesson allocations,
deferral, source-grade catalogue labels, stream participation, confirmed learner
follow-up suggestions, approval history and protected lesson preparation.
Backend migration `schemes.0006` must precede this client. Legacy entries remain
readable without backfill. The backend coverage matrix in
`server/docs/academic-year-execution-recovery.md` records the exact remaining
follow-up implementation and validation for partial regeneration, historical
coverage suggestions, explicit ambiguous future-term selection and the real
scheme-to-evaluation/report regression. The review UI now requires selected
unfinished slots and explicit preview confirmation; prepared/delivered entries
remain protected. Planning term choices show names/dates and honor valid route
terms without substituting another term. Historical suggestions require teacher
acceptance and selected topics are deduplicated.

The isolated worktree continues `fix/cbc-rollover-policy-and-review`; the original
Phase 3 workspace was never staged, stashed or edited.

ICT correction validation: modal and protected-command batch passed all 14
tests. The added pending ICT case renders the backend common-provision label,
keeps it outside omission requests even with an older omission acknowledgement,
and does not execute automatically. Existing stale-response, workspace-change,
actionable review and command recovery tests remain passing. Full ESLint and
focused ESLint passed. Typecheck still fails on existing generated Next PageProps
parameter contracts. `check:architecture` still fails on expired error-copy
baselines. The single production build attempt fails because Turbopack rejects
the linked node_modules outside the worktree root. No baseline was extended and
no unrelated route or dependency setup was changed.

Focused modal and protected-command recovery tests: 13 passed. Full ESLint and
focused ESLint passed. Typecheck passed before build-generated route types;
after generation it reports existing synchronous `params` route definitions
where Next 16 requires promises, including CBC session outcome and revenue routes.
No changed transition file appears in those errors.

The required architecture aggregate was run and failed at the existing error-copy
guard (including expired October baseline entries). Remaining architecture scripts
were also run sequentially; existing form, workspace and reporting-size guards
also fail. These guards were not bypassed or their baselines changed.

`npm run build` fails because Turbopack rejects the linked worktree `node_modules`.
The webpack fallback compiles successfully, then fails at the existing route
`cbc/teaching/sessions/[sessionId]/outcomes/add` PageProps type mismatch. Build
completion is therefore not claimed. No unrelated routes were changed.

The modal tests cover edited defaults and stale summaries, submitted defaults,
newer review responses, workspace changes, failed refreshes, subject review
navigation, preserved learner exceptions and reviewed confirmation. The existing
protected-command tests cover recovery of the original pending command.

Deployment and policy verification instructions are owned by backend
`server/apps/cbc/data/ROLLOVER_POLICY.md`. Deploy backend policy/contracts first,
then this frontend, and refresh reviewed previews. Recover pending commands using
their saved identity before submitting a changed plan. No production commands
were run during this work.

Scheme assignment follow-up: rejected candidates remain visible with backend reasons and permitted recovery. Empty candidate and all-ineligible messages are distinct; stream-selection validation remains independent of class selection. Focused CreateSchemePage/API tests: 37 passed. TypeScript and scoped ESLint passed. Architecture check passes boundaries/pages/loading then stops at existing error-copy violations and expired baselines; no guard was suppressed.


## Scheme application sharing

Use with another class consumes backend eligibility reasons. Already applied
classes are read-only, and empty targets, loading and fetch errors are distinct.
After apply, selection clears, targets reload and detail reloads. Scheme cards
remain shared; View classes and detail class badges navigate with a stable
`application` query ID. Class filters accept secondary applications. Lesson
preparation and lesson-plan return links carry selected class/context. Shared
content drafts survive detail refresh. Class reflections are read-only projections
of that application's lesson reflections; empty execution stays empty.

Validation: 55 scheme/API tests passed; TypeScript and scoped ESLint passed.
Backend: 13 focused MySQL tests passed including isolation of origin execution,
secondary class filtering, invalid IDs, target exclusion and retry idempotency.
Django and migration drift checks pass; no new migration. Frontend architecture
stops at existing error-copy violations and expired baselines. Browser back/forward
is represented in URL state; no interactive browser E2E run was performed.
The screenshot's specific persisted records were not identifiable; the local
fixture verifies two persisted applications and consistent list/detail counts.

Production build attempt: Turbopack rejects the existing linked node_modules
directory because it points outside the filesystem root. Dependency layout was
left untouched; final TypeScript and scoped ESLint pass.

## Recorded lesson evidence pagination

The lesson-record reader consumes the evidence list's count/next/previous/results
contract. The prior array declaration hid populated responses as empty. getAll
has one consumer (the session reader); the separate by-session-outcome action
retains its array contract. No backend contract or stored evidence changes.

Load more uses the existing authenticated client, shared trusted-next validator
(extracted unchanged from the sessions adapter), and TanStack infinite queries.
Only the page number comes from next; source filters are fixed by the reader.
Organization, actor, generation and session remain in query identity. Initial
malformed envelopes fail explicitly; later failures retain records with retry.
Completion does not affect this read-only viewer or expose mutation controls.

Work fixture: 48 records, ten per initial response. Initial display uses one
request, then one request per explicit Load more; no eager all-page scan or
additional count read. This is a request-graph measurement, not production
latency/capacity evidence. Rollback is a frontend commit revert.

Verification: 16 focused tests and scoped ESLint passed. Mounted production-envelope, pagination, failure/retry, empty,
malformed and navigation-isolation tests plus existing sessions adapter tests.
Browser verification of /sessions/[id] was unavailable (no browser runner or
authenticated production fixture). Full architecture stops at existing error-copy
violations/expired baselines. After build regenerates route types, typecheck reports only the existing
CbcReferencePagesEditor test fixture error. Production build passed. Full check outcomes are recorded
in the task report; no guardrails or unrelated baseline files were changed.

Full lint reports one existing react-hooks/globals error in
useAcademic.operationalScope.test.tsx. Scoped ESLint and diff whitespace checks
pass. No interactive browser run was performed.

### Recorded evidence navigation and document layout

The session extension now uses the existing session summary (one bounded request,
no evidence-page scan) and links to the existing outcomes workspace with a local
session return destination. The outcomes workspace uses the lesson title; its
child uses the outcome description. Browser titles use the shared semantic title
provider. Observations are visible immediately, with attendance-eligible counts
and optional curriculum/nonparticipating details. Outcome filters describe record
presence and taught coverage separately.

Both surfaces require in-progress lifecycle and the server-projected
viewer_actions.can_advance_teaching_record for recording controls and assistant
actions. Completed viewing links omit mutation intent. Child links retain the
parent URL and its originating-session return context; direct child URLs fall
back through the parent to the session. Protected commands, bulk entry, follow-ups
and closure checks retain their existing owners.

Validation: 20 focused runtime/adapter tests passed; scoped ESLint passed. Full
lint remains blocked by useAcademic.operationalScope.test.tsx react-hooks/globals;
typecheck by the existing CbcReferencePagesEditor.test.tsx fixture type mismatch.
Production build passed. Architecture stops at existing expired error-copy
baselines. No browser runner/authenticated fixture was available, so actual
responsive rendering, keyboard traversal and authenticated refresh remain
unverified. No production data was changed.


### Compact lesson and observation presentation (2026-12-12)

Recorded observations now start collapsed behind a native button with expanded
state and a controlled learner-row region. The region stays mounted while
hidden to preserve edits; changing session/outcome resets disclosure and keys
row identity. Request failures, loading, attendance guidance, pending-command
recovery and class recording remain outside the hidden rows. Explicit continue
recording reveals individual rows. Completed lessons retain the existing
server-authority/lifecycle guards despite legacy recording query parameters.
The outcome description remains the heading and semantic title.

The session header renders context and nonempty time/venue/term/type in two
plain paragraphs. The duplicate scheduling container is removed; the existing
start-window message, lifecycle badges, actions and historical notices remain.
SessionMetaItem still serves the learner attendance surface. The learners page
uses the lesson title and one summary of three unchanged independent values.
CBC parallel metadata uses UTF-8 middle dots and omits missing fields.

This presentation change adds no HTTP calls, count queries, cache or mutation
path. Evidence pagination and session-to-outcomes navigation remain intact.
Hidden editors retain the existing bounded data/render work; no lazy-fetch or
production performance improvement is claimed. Rollback is a frontend revert.

Validation: 43 focused tests pass across five files, including mounted disclosure,
recording/read-only, identity reset, learner summary and metadata tests plus
existing pagination coverage. Scoped lint and production build pass. Typecheck
still reports only the existing CbcReferencePagesEditor fixture mismatch. Full
lint fails on the existing useAcademic.operationalScope react-hooks/globals
finding. Architecture aggregate stops at existing error-copy violations and
expired baselines; individually running the remaining guards also finds existing
form, workspace, teaching-memory navigation and report-size violations. Other
guards pass. No baselines or unrelated files were changed.

No browser tool or authenticated fixture was available for /sessions/80,
/cbc/teaching/sessions/80/outcomes/573/evidence or its learners route. Desktop,
narrow layout and actual native keyboard activation remain unverified in a
browser; mounted tests exercise the native button's click/ARIA state and
wrapping paragraph structure. Production records were not mutated.
