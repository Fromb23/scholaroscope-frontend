# Mandatory scheme application for new preparation

## Teacher scheme summary, term review and creation actions

The schemes plugin registers a compact Teaching Today section through the shared
slot registry. It uses the server's current academic contexts and bounded,
attention-prioritized class-application summaries. Empty, historical-only,
loading and failed reads are distinct; failures never render zero delivery.
Weekly plan remains available beside Term review. Review filters and 20-record
pages retain application, return navigation and URL state. Preparation and
session/reflection/evidence navigation retain the selected review context.
Historical and archived ID reads request all lifecycle states under existing
server authority. The class selector includes retained historical applications.
Next-term creation uses server-projected eligibility and normal creation, with
a link back to the previous-term review and existing opt-in previous-work reuse.

Metric definitions belong to backend `server/docs/lesson-scheme-preparation.md`
and `apps/schemes/services/term_review.py`; this client does not calculate totals.
Shared rows and allocated flexible slots use the existing backend projection.
The typed adapter and query hook scope cache keys by organization, actor,
workspace generation, operating context, application, filter and page. Existing
successful lesson/session change events refresh mounted reviews; remounts always
refetch, including after scheme editing/creation. Abort signals and separate
scope keys prevent late former-workspace responses from replacing current data.

Step 3 uses one primary footer action: build the selected range, draft pacing,
then explicitly accept the current preview before continuing. Range reconciliation
is secondary and preserves the existing manual-edit confirmation. A saved range
fingerprint requires rebuilding after range changes. Preview dependency changes
clear acceptance; restored acceptance requires successful server preview identity
revalidation. Signed acceptance and generation receipts remain authoritative.
Requests are fenced against duplicate clicks, and failures retain inputs with
an inline alert that receives focus. The canonical pacing advisory and checkbox
helper are visible. The footer stays visible above mobile navigation.

Verification: 123 focused frontend tests pass across 18 suites, including wizard,
review, adapter, navigation, actor/workspace response fencing and dashboard
composition. Scoped ESLint and diff checks pass. Typecheck reports the existing
CBC reference-editor fixture's incomplete curriculum context. Architecture checks
pass boundaries, thin pages and loading, then fail on expired error-copy baselines. Webpack compiled successfully in 52s,
then stopped at the existing CBC outcomes/add route params/Promise type error;
no typecheck or architectural gate was disabled.
Actual components with workspace CSS were browser-tested with mocked data and
navigation at 1440px and 390px: both views render without horizontal overflow or
browser errors and filtering updates its selected state. This is component
fixture verification, not an authenticated production-data end-to-end run.

Deploy backend before frontend; no migration is required. No Phase 3
infrastructure, HOD/Principal interfaces, rollover or automatic transfer changed.

Calendar recovery in the scheme wizard uses the selected term and existing
term-management route with a validated internal return destination. Only the
projected academic-setup capability exposes management navigation. Incomplete
setup is announced and focused at its actionable Step 2 notice, without a second
copy in the validation banner. Other failures retain their own presentation.
The link awaits durable wizard persistence before navigation; failure leaves the
teacher on the wizard. Return restores Step 2 and existing title, context, load,
sequence and choices. Lifecycle and planning-term queries refetch on mount;
calendar completion never submits generation. Workspace authority is checked
again after the save before navigation.

Validation includes mounted save/navigation/remount recovery, instructor link
restriction, destination transition actions and freelance subject copy. Production
build and scoped ESLint pass. Full typecheck retains the existing
CbcReferencePagesEditor test-fixture error; full lint retains the existing
useAcademic.operationalScope react-hooks/globals finding. Architecture stops at
existing error-copy violations and expired baselines; no baseline was changed.
There is no browser automation tool in this session, so authenticated real-route
and responsive browser verification remain unperformed. No production records
were modified. No migration is required; deploy the paired backend first.

The backend owns this rule. CBC and generic scheme-supported teaching require an
active application for the current organization, responsible teacher, operational
class subject and term, with a generated scheme. The old organization and
assignment flags are retained compatibility metadata and cannot disable creation
enforcement. Cambridge explicitly declares schemes unsupported; this does not
claim Cambridge lesson-preparation feature parity.

Preparation resolves its class/term context through the existing curriculum
context adapter. Pending or failed resolution blocks submission. A missing
application offers creation and authorized compatible schemes, without choosing
one automatically. Existing scheme pages receive the exact class subject, term
and internal return destination. Apply remains an explicit teacher action under
the existing compatibility, lifecycle and authorization checks.

Before following a scheme link, the preparation hook durably saves title, theme,
references and content selections through classroom draft storage, partitioned by
actor, organization, class subject and term. Failed device persistence keeps the
page open. No draft content enters a URL. Returning remounts the context query
and refetches authority; it never generates automatically. The CBC selector
filters restored outcomes against currently available canonical content and
explains removed selections. Backend normalization remains authoritative.

Workspace generation and actor identity partition the query and draft state.
Late responses for another class/term cannot populate the selected context.
A rejected creation refreshes application status so changed authority can be
resolved through the same actions.

Validation: 66 focused tests passed, including query loading/failure/retry,
late response isolation, return refresh, durable preparation restoration and
workspace draft isolation. TypeScript and scoped ESLint passed. Frontend
architecture passes boundaries, thin pages and loading checks, then fails at
the existing expired error-copy baseline; it was not changed. No browser E2E or
native PDF rendering claim is made.

No schema migration or historical reassignment is introduced. Existing lessons
retain their lifecycle. Multiple scheme-entry links, reflection-to-scheme
projection and historical linkage redesign are deferred. Backend deployment must
precede this client. Rollback is a paired code revert; retain existing history.

Resumed verification (2026-12-11): 17 focused preparation/context/draft tests
passed; TypeScript and scoped ESLint passed. Architecture again stopped at the
existing error-copy baseline after boundary, thin-page and loading checks passed.

## Scheme workflow cleanup (December 2026)

Creation retains its heading while context loads and across wizard steps. The
manual title remains protected from asynchronous defaults; semantic page titles
follow the current scheme title. Detail uses the stored title, compact class
context, a planning sentence, collapsed secondary metadata and the existing
responsive ActionMenu. The main list and Learning Weeks structure are preserved.
A labelled selector navigates exact application IDs with existing URL state.
Formal approval/reopening use server capabilities; revision tools and history
remain available separately. Calendar meaning is read-only; notes remain editable.
Existing applications block creation early and carry exact application links;
late conflicts retain their domain context through generation jobs.

Validation: 96 focused frontend scheme/API/error tests and scoped ESLint passed.
TypeScript passed before production build generated unrelated route checks.
Architecture passes boundaries, thin pages and loading, then stops at the known
expired error-copy baseline. Turbopack build cannot follow this worktree's
external node_modules symlink. Webpack compiled, then failed on existing params
Promise types in CBC outcomes/add and revenue cycles/statements routes; subsequent
typecheck reports those same generated route errors. No baseline was modified.
Browser attempt using installed headless Edge produced no screenshot; a subsequent
hidden browser launch was rejected by automatic tool policy. Desktop/narrow visual
inspection, menu interaction and authenticated loading/error rendering remain
unverified. No visual verification claim is made.

Backend must deploy first. No migration is required; preserve receipts and approved
history on rollback. No lesson-plan redesign is included.

## Lesson cleanup checkpoint (incomplete)

Lesson list rows show one title, class/subject/term, status/date and a compact
Open action with secondary actions in the existing responsive ActionMenu.
Search, grouping, filters, archive and return navigation remain in the existing
page. Detail/edit publish semantic titles; loading has an explicit heading.
Expanded scheme entries display existing projected reflection text as read-only
prose and an explicit empty state.

Validation: 19 focused lesson tests and 13 scheme/detail tests passed; scoped
ESLint passed. TypeScript reports the three previously documented generated
route params errors only. Architecture passes boundaries, thin pages and loading
then stops at expired error-copy baselines. No rendered desktop/mobile browser
verification was completed. No migration is required.

That checkpoint left canonical scheme-entry preparation prefill, application-specific
linked lesson titles/reflections and safe deletion incomplete. Safe deletion is
implemented below; the other scheme linkage work is outside this change.

## Safe lesson-plan deletion

List and detail More menus expose Delete lesson plan. The confirmation names the
lesson, explains preservation of linked academic records and uses the existing
accessible responsive modal. Backend can_delete/delete_blocked_reason controls
submission, including changed eligibility reported by the server.

The lesson-deletion command persists the exact target, operation ID and active
revision before sending DELETE. Submission is fenced against repeats and current
workspace authority. Uncertain results retain the command; the lesson list offers
explicit recovery after reload even when the deleted row is absent. A pending
command cannot be repurposed to delete another lesson. Success emits the existing
lesson change event to refresh lesson lists/detail and mounted scheme detail.
Workspace-generation changes clear manual lesson state and fence late responses.

Backend migration lesson_plans.0009 must precede backend code and this client.
Deleted preparation remains in backend audit storage; this UI does not claim to
permanently erase academic history.

Deletion validation (2026-12-11): 64 focused lesson, scheme, protected-command and
classroom-draft tests passed, including ambiguous deletion recovery after remount
and repeated-confirmation fencing. Scoped ESLint and git diff --check passed.
TypeScript reports only the existing generated params/Promise errors in CBC
outcomes/add, revenue cycles and revenue statements. Webpack production code
compiled successfully in 51 seconds, then stopped at the same CBC route type
error. Architecture passed boundaries, thin pages and loading, then stopped at
expired error-copy baselines. No connected browser automation tool was available;
rendered desktop/mobile interaction is not claimed as verified.

## Canonical entry/application preparation

Scheme entries consume a batched, selected-application preparation projection.
Prepare lesson links to `/lesson-plans/new` with entry/application hints and a
validated internal return destination. It performs no write. Existing plans show
the selected class's lesson title and Open lesson plan, including archived/used
history. Unresolved or ambiguous linkage never offers Prepare.

The existing canonical screen loads backend-validated context and prepopulates
the selected class, provider source and canonical strand/sub-strand/outcomes.
The class selector is locked for this context. The teacher supplies the required
title and references and uses the ordinary generation workflow. A durable
protected command submits canonical creation with the entry, application,
revision and operation ID; uncertain saves can be confirmed after remount.
Existing-plan conflicts refresh context and open the existing plan without
replacing its contents or starting a second generation.

Existing classroom preparation drafts are partitioned additionally by
entry/application; typed edits persist on the device and restored drafts take
precedence over initial prefill. Organization, actor and workspace generation
partition context queries and fence commands and late completion navigation.
The return URL carries application, week and entry; the existing scheme detail
restores that expansion without changing the Learning Weeks layout. Save,
generation, title edits and deletion refresh affected lesson/scheme projections
through the existing lesson change event.

Backend migration schemes.0008 and the backend contract must precede this client.
The backend owning document describes the read-only legacy inventory and explicit
idempotent repair command. No production repair was performed. Keep link data,
receipts and deleted-plan history on rollback; rollback is a paired code revert.

Validation (2026-12-11): 99 tests passed across 20 focused scheme, canonical
lesson, preparation draft, context fencing and protected-command suites. Scoped
ESLint and diff checks pass. TypeScript passed before the production build;
after route type generation it reports only the three documented params/Promise
errors in CBC outcomes/add and revenue cycles/statements. Webpack compiled in
55 seconds, then stopped at the existing CBC route parameter type error.
Architecture passed boundaries, thin pages and loading, then stopped at the
existing expired error-copy baseline. No check was bypassed. No connected browser
automation session was available; authenticated rendered desktop/mobile behavior
is not claimed as verified. No merge, deployment or production-data mutation was
performed.

Resumed verification (2026-12-11): 119 tests across 25 focused scheme, lesson,
preparation and draft suites passed. Scoped ESLint and diff checks passed.
TypeScript still reports exactly the three generated route params/Promise errors
listed above; architecture still stops at expired error-copy baselines. No browser
automation tool is connected, so authenticated rendered behavior remains unverified.

## Session reflection and evidence correction

The actual `/sessions/[id]` route renders core SessionDetailPage. Its H1 and semantic
browser title prefer linked preparation title, session title, then Lesson. Reflection
save keeps the session open. The AI checklist places reflection before coverage and
performance evidence. Canonical outcome confirmation is available after reflection,
including a fallback for failed/empty/needs-review AI processing without retyping.
The existing curriculum extension continues to own class/individual evidence entry.
Explicit closure consumes backend readiness. Backend deployment precedes this client;
no migration is required by this correction. Historical repair is an explicit operator
command documented in the owning backend lesson preparation contract.

Validation: 20 focused session component tests and TypeScript pass. Architecture stops
at the existing expired error-copy baselines after boundaries/pages/loading pass.
No connected browser document session exists, so rendered desktop/mobile workflow
verification remains unperformed. See backend validation limitations before release.

Final session validation: 26 focused tests pass, including two mounted hook tests
that fence late session reads and delivery mutation responses after workspace changes.
Scoped ESLint passes. TypeScript passed before build. Webpack compiled successfully
in 45 seconds, then failed at the existing CBC outcomes/add route params/Promise
contract. Generated TypeScript checks subsequently report the same three documented
CBC outcomes/add, revenue cycles and revenue statements errors. No baseline was
changed or bypassed. The session hook receives organization/actor/generation scope,
clears remote state on scope change and rejects stale responses. Delivery input state
resets across session/workspace identities. No authenticated browser session was
available; desktop/mobile visual inspection remains unverified.

Final closure actions require a fresh explicit click with current backend readiness;
reflection/evidence refreshes never inherit an earlier close intent. The final focused
suite has 27 passes, including the real-route title and explicit-action regressions.

## Entry-constrained curriculum scope correction

Canonical entry preparation now passes the backend entry outcome snapshots through
an optional curriculum-neutral provider constraint. CBC filters catalogue choices
by plugin plus outcome identity and source/scope IDs; a single permitted scope is
fixed context. Multiple scopes remain selectable within that constraint. Source
synchronization includes the content profile, independent of the teaching grade.
The ordinary compatible-content path remains available without an entry.

Draft hydration completes before entry reconciliation or autosave. Valid selections
remain intact; incompatible selections use the first permitted scope and show a
correction notice. Title, theme and references are retained. References aligned to
another topic are flagged by resource and original topic and block submission until explicitly confirmed or removed; they are
never silently retagged. Entry/application/actor/organization draft partitioning
and exact pending-command recovery remain in the existing infrastructure.
Context refetch reconciles scope without applying text defaults. Submission checks
application, class subject, term and authorized scope. Curriculum-scope HTTP 400
messages pass through the safe allowlist into inline validation and the accessible
summary; draft-save failures are distinguished from generation failures.

This corrects the confirmed unconstrained editable state and draft bypass using
existing projections, providers, query fencing and draft storage. No new requests,
backend contract, migration, cache or service were introduced. Backend intersection
validation remains authoritative. Rollback is a frontend code revert; retain drafts
and protected-command receipts. No Phase 3 or production data changes were made.

Validation: 113 frontend tests across 25 focused suites passed. All 15 backend
entry-preparation invariant tests passed against an isolated SQLite test database,
including entry outcome subsets, secondary applications, and rejected mismatches.
Scoped ESLint and diff whitespace checks passed. TypeScript reports only the three
previously documented generated route params/Promise errors. Webpack compiled in
49 seconds, then stopped at the existing CBC outcomes/add route type error.
Architecture passed boundaries/pages/loading then stopped at expired error-copy
baselines. Separate plugin-boundary checks passed; forms and workspace guards
report pre-existing findings in unrelated files. No check was bypassed.
No connected browser session was available; rendered interaction and an actual
browser-submitted payload remain unverified. Scope identity and catalogue ordering
were exercised with isolated fixtures. No production writes were attempted.

## Canonical readiness and resumption (December 2026)

Persistence is not preparation readiness. The backend projects INCOMPLETE/CONTINUE,
GENERATING/PROGRESS, FAILED/RETRY, READY/REVIEW, or the historical lifecycle/OPEN.
Review uses backend eligibility and remains a separate step before scheduling.
Manual preparation uses the supported draft normalization and pedagogical validation.

Default preparation resolves class/term application and lists all applicable entries,
including existing preparations; selection enters the same constrained canonical form
as scheme preparation. Empty drafts retain their ID. Pending creation is confirmed
before another operation. Active generation reconnects to its existing job; failure
stays visible and retry uses the existing generation endpoint. Ready and historical
preparations open detail. Workspace identities fence state and navigation. Lists and
detail consume projected readiness rather than treating every draft as reviewable.

The protected creation boundary, generation lock and downstream session entry/application
link remain authoritative. Reflection and evidence progression are unchanged. No schema
migration, historical relinking, production repair, Phase 3 change or new generation
service is introduced. Deploy backend before frontend; rollback as paired code reverts.

Validation: 120 focused frontend tests pass; scoped lint and diff checks pass. Backend
entry invariants pass on MySQL including concurrent creation; active-job reuse/retry
identity also passes. Backend architecture, Django checks and migration drift pass.
Full API checks have six unchanged fixture errors assigning Grade 7 English to a
Grade 8 Cambridge cohort. Session closure retains its documented self-managed-admin
viewer_can_advance baseline failure. TypeScript reports the three generated route params
errors plus the unchanged CbcReferencePagesEditor test fixture context cast. Frontend
architecture stops at expired error-copy baselines after boundaries/pages/loading pass.
No connected browser document session exists: rendered success, failure/retry, refresh,
and narrow-screen journeys remain unverified; source tests are not visual verification.

## Interrupted task continuation: session evidence (2026-12-11)

The CBC session detail extension reads evidence with both source type SESSION and
exact session ID. The query key includes organization, actor and workspace generation.
Recorded performance expands in place within the lesson, preserving the lesson
context; it has no mutation controls. Loading, denied access, failed requests with
retry, and successful empty results are separate states. This reader consumes
teacher-recorded performance, not AI outcome attribution. The existing outcome
editor additionally hides recording actions outside IN_PROGRESS.

The actual SessionDetailPage now uses one class/subject/date context line, collapses
scheduling metadata, and omits the redundant completed post-lesson panel and completed
attendance statistics strip. This is a partial cleanup, not completion of the full
requested compact lesson-record design.

Validation: 38 focused reader/session tests passed; scoped ESLint passed. TypeScript
reports the four previously documented generated-route/fixture failures. Boundary,
plugin boundary, thin-page and loading checks pass; error-copy checks fail on existing
expired baselines. No connected document/browser session was available, so rendered
desktop and narrow viewport journeys remain unverified.

Automatic preparation reconciliation, ambiguous contextual selection and supplementary
application-owned entries remain unimplemented. Existing explicit entry preparation
must not be described as satisfying that request. No migration or API shape change is
introduced by this frontend reader.

## Completed reconciliation and lesson-record continuation (December 2026)

Default preparation now selects authorized curriculum content directly. It submits
application/revision context through the same durable command and canonical creation,
generation, review and recovery path as Prepare lesson from this entry. The server
links a single suitable unprepared topic entry or creates an application-owned
supplement. Ambiguity renders one contextual choice inside preparation; the draft
remains in place. Explicit selection preserves the chosen entry. References and
compatible earlier-grade content retain their canonical identity. Stale-revision
rejections refresh the application snapshot; pending creation recovery stays partitioned
by actor, workspace generation and application.

The actual /sessions/[id] component keeps the lesson title visible with one class,
subject and date line and lifecycle status. Preparation has one record link. Scheduling
and participating classes collapse; preparation, attendance, reflection and evidence
remain accessible in the lesson record. Completion removes current-action, checklist,
redundant completion panels and attendance statistic strips. Open lessons retain one
current-action panel and the attendance, delivery/reflection, outcome confirmation,
performance and explicit-completion controls. Reflection remains in the canonical
workflow; completed reflections use the independently authorized backend projection.
The accepted schemes main page and Learning Weeks layout are unchanged.

Recorded performance expands in place on the same lesson, including completed lessons.
It displays the exact session's learner, outcome, observation and rubric/score/narrative
records without mutation controls. Successful empty, loading, request failure and
access-denied states are distinct. AI curriculum attribution is identified separately.
CBC evidence editor controls are also hidden outside IN_PROGRESS; the backend enforces
closure for creation, update and deletion. Nothing reopens or backfills a lesson.

Deploy backend migrations schemes.0009 and schemes.0010 plus the backend contract first.
Create payload fields already exist; entry becomes optional when application/revision
are supplied. Ambiguity uses scheme_preparation_choice with context.entries. Session
detail adds recorded_reflection (string or null), filtered by reflection authority.
The backend owning document describes migration ordering and safe rollback limits.

Validation: 115 focused frontend tests pass; changed-file ESLint and diff checks pass.
Boundary, plugin boundary, thin-page and loading checks pass. Architecture's error-copy
stage still fails at existing findings/expired baselines. TypeScript retains the three
generated route params/Promise errors and the CbcReferencePagesEditor fixture cast.
Webpack compiled successfully, then failed on the pre-existing CBC outcomes/add route
parameter contract. No architectural check was bypassed.

Local headless Edge rendered the actual /sessions/80 route with isolated API fixtures,
at 390x844 and 1280x844. Scheduled, in-progress, completed-with-records, legacy completed
without evidence, and denied-evidence states were inspected. Recorded evidence and
reflection disclosures opened correctly; tested pages had no horizontal overflow.
Screenshots are in the Windows temp directory as rollover-session-STATE-narrow.png
(the COMPLETED artifact is desktop width). These are fixture browser checks, not a
live authenticated backend end-to-end or production-data verification. Preparation
contracts and exact source linkage were exercised by backend integration tests and
frontend workflow tests; an actual browser-submitted generation journey was not run.

The final focused backend run passed 66 SQLite tests. MySQL concurrency tests are added
but remain unexecuted locally because the validation login was rejected. That limitation
must not be interpreted as SQLite proving row-lock/concurrent submission correctness.

## Calendar placement and weekly detail (December 2026)

Default preparation resolves today's teaching week through the completed term
calendar in Africa/Nairobi. Missing/reopened calendars, dates outside the term,
and holiday/exam periods require an explicit valid teaching-week selection.
Historical/future planned dates require selection and must fall inside that week.
Entry-origin preparation retains the entry's week. Reconciliation examines only
that week's template entries and the selected application's supplements. Canonical
topic identity and authorized outcome containment remain required; ambiguity returns
the existing contextual entry choice. Additional lessons never change weekly load.

The create payload adds optional scheme_week (scheme-week ID). Scheme detail adds
calendar_weeks with dates, current-period identity, preparation eligibility and an
explanation. Backend deployment precedes this client; no migration is required.
The canonical preparation page offers teaching-week selection. The scheme route
renders one URL-selected chronological week, including calendar breaks/exams, with
Previous/Next boundaries and Current week navigation. Invalid week URLs require
selection; they do not fall back to week one. Entry links retain application/week
and safe return context. Linked titles/actions are immediate; secondary lesson
information and read-only reflections are disclosed per lesson.

Teacher field drafts use the existing actor/organization-scoped classroom draft
store, keyed by scheme and stable entry/week IDs. Week navigation retains edits;
workspace generations fence restoration. Existing lesson-change notifications refresh
the selected application. Navigation uses the existing full scheme/week responses;
no full evidence requests or all-week detail prefetch was added.

Validation: 63 focused scheme/preparation/draft tests pass. Headless Edge on the
actual scheme route with isolated API fixtures verifies current default, Previous
boundary, holiday action suppression, Back/refresh restoration and no horizontal
overflow at 390 and 1280 pixels. Screenshots: Windows temp week-placement-390.png
and week-placement-1280.png. This is not live authenticated creation/generation
verification. Production compilation and all 92 static pages complete. Standalone
TypeScript retains the unchanged CbcReferencePagesEditor.test.tsx context-cast error;
full lint retains useAcademic.operationalScope.test.tsx react-hooks/globals; architecture
stops at existing error-copy findings/expired baselines. Scoped lint passes. No
performance improvement or capacity claim is made.

The browser fixture also verifies unsaved Learning Experiences survives navigation
from week 3 to week 2 and back. Scheme textarea labels now bind to stable input
IDs for keyboard/screen-reader access. Six final backend placement tests pass.

## Linked lesson navigation and observation disclosure

Preparation detail now checks the persisted session ID through the existing
session-detail hook and shows a compact View lesson link after access resolves,
regardless of preparation or session lifecycle. It preserves a validated return
URL. Missing linkage, pending access, denial and failed reads have distinct copy;
failed access checks offer retry. The backend LessonPlan.session relationship is
one-to-one, so multiple linked sessions are not representable by this contract.
No backend projection or migration is necessary. This adds one exact session
read per mounted linked preparation, with no session-list scan or write.

The outcome evidence page uses one native button disclosure for its entire
Recorded observations body, including learner records, attendance context,
pending recovery and nonparticipating learners. It starts collapsed and resets
when session/outcome changes. The hidden body remains mounted to retain editor
state; collapse does not invoke reset or discard pending operations. Completed
lessons retain read-only rows even with recording query parameters. The compact
preview distinguishes loading/failure from zero evidence. Existing pagination
adapters and recording authority remain unchanged. Rollback is a frontend revert.

Validation: 55 tests in seven focused suites pass, including mounted linked-session
navigation for differing IDs and all three statuses, missing/denied/failed linkage,
real evidence expansion, complete-body hiding, draft retention, pending recovery,
completed-query protections and pagination. Changed-file ESLint and diff checks
pass. Full lint fails in the unchanged useAcademic.operationalScope test at line 33
(react-hooks/globals). Typecheck reports the existing three generated route params
errors and CbcReferencePagesEditor.test fixture context cast. Webpack compiles in
67 seconds, then fails the existing CBC outcomes/add params check. Architecture
passes boundaries, thin pages and loading before failing existing error-copy
findings and expired baselines. No checks were bypassed. No connected browser
session or installed browser automation package was available; desktop/narrow
rendering and native keyboard activation remain unverified. No production writes,
merge or deployment were performed.

## Compact scheme detail presentation (December 2026)

The saved title and lifecycle now use a semantic header. Scheme totals are inside
Scheme details; class selection retains the application URL and single-class text.
Selected-week navigation leads directly to divided lesson rows. Entry disclosures
retain local drafts when collapsed and expose their dirty marker. Preparation
renders one canonical action without repeating the title. Completed-action wording
requires selected-class confirmed taught coverage; USED/ARCHIVED alone does not
prove delivery. Inapplicable entries are excluded from the selected-week list.
Reflection help appears with the expanded reflection, scoped to selected context.

More opens explicit revision or history views. A visited review stays mounted while
hidden so returning to lessons or switching modes retains the revision draft.
The existing capability gates, pending recovery, preservation confirmation and
mutation/refetch handlers remain in the owning panel. No backend contracts, week
allocation, capacity, query infrastructure or mutation endpoints changed. Initial
render no longer mounts the review hooks; opening More itself does not write.
Rollback is a frontend revert and must preserve stored teacher drafts and receipts.

Validation: 65 scheme tests across 16 suites pass, including mounted page coverage
for header/title, boundaries, URL restoration, class switching, entry expansion,
dirty collapse, historical controls and inapplicable entries. Scoped lint and diff
checks pass. Full lint reports the existing useAcademic.operationalScope.test.tsx
render-assignment error. TypeScript reports the same three generated route params
errors and CbcReferencePagesEditor fixture cast. Webpack compiled in 37.4 seconds,
then failed on the existing CBC outcomes/add route params contract. Architecture
passes boundaries/pages/loading then stops on existing expired error-copy baselines;
plugin boundaries pass; workspace check reports existing expired baselines and the
admin/instructors finding. No exceptions or checks were weakened.

No connected browser/document session was available. The mockup attachment was not
present in the task context; the written hierarchy governed implementation. Actual
1366x768 and narrow viewport fit, focus interaction and authenticated rendered
journeys remain unverified. Mounted component tests do not establish visual parity.

## Scheme detail mockup presentation (2026-12-12)

The downloaded desktop/mobile reference governs only scheme detail content. The
saved title, compact actions, bordered week toolbar and numbered lesson rows reuse
existing projections and navigation. Mobile rows stack context above status/action.
Scheme metadata remains a compact disclosure; revision/history stay under More.
Lesson disclosures start closed, including recovered dirty drafts. Entry deep links
open read-only information; a separate explicit edit action reveals draft fields.
Existing storage, unsaved warnings, save handlers and canonical preparation links
remain in place. Editor state is partitioned by workspace/actor/scheme context.

This corrects the combined disclosure/editor state without adding requests, caches,
contracts or dependencies. Total remote work is unchanged; collapsed lessons avoid
mounting their detail/editor surfaces. Rollback is a frontend commit revert, retaining
device drafts. The application shell and other pages are unchanged.

Validation: 69 tests across 17 focused scheme/API suites pass, including collapsed
entry, deep-link viewing before editing, retained drafts, application and week URL
context, history and historical protections. Scoped ESLint and diff checks pass.
Full lint reports an existing react-hooks/globals error in
useAcademic.operationalScope.test.tsx. TypeScript reports the three documented
generated route params/Promise errors and the existing CbcReferencePagesEditor
test context cast. Webpack compiles successfully, then fails at the same CBC
route params type check. Architecture passes boundaries, thin pages and loading,
then stops at the existing expired error-copy baseline. No check was bypassed.
The reference image was opened and inspected. Local Edge route screenshots were
attempted at 1366x768, 390x844 and 360x844; the unauthenticated browser remains
at session restoration. Actual lesson layout, overflow and rendered interactions
could not be visually verified; visual equivalence is not claimed.


## Teaching-detail enrichment and editing (2026-12-12)

Scheme detail offers one selected-week Generate missing teaching details action
and an entry action where backend eligibility reports missing fields. Backend
projections and scheme edit capability govern visibility; role names do not grant
authority. A one-time confirmation explains shared template suggestions versus
selected-application supplementary content. No application is chosen arbitrarily.

The typed adapter and owning hook use protected commands for durable acceptance,
actor/workspace/generation-partitioned queries for progress, exact pending-command
recovery and server job recovery. Queued, running, partial, failed and complete
teaching-detail states are visible. Retry targets current missing fields. Completion
refreshes authoritative scheme data without a browser reload. The editor retains
local dirty fields while accepting new server values for untouched fields, and
sends only teacher changes. Stored field bases survive draft recovery; older
recovered drafts retain their complete local values.

Edit week notes sends notes only. Edit lesson fields is a compact secondary button
revealing four inputs with Save and Cancel. Existing collapse/draft protection
remains. Delivered-entry and scheme lifecycle reasons remain visible. Reflection
is read-only from the corresponding lesson. The duplicate Scheme details
disclosure is removed without deleting stored metadata. The approved compact
lesson/week hierarchy is retained, without adding a statistics dashboard.

Validation includes focused mounted tests for generation scope/progress/partial
retry, Save/Cancel, notes-only changes and local/server draft merging. Scoped
ESLint and diff checks pass. TypeScript retains the three generated route params
errors and CbcReferencePagesEditor fixture cast; architecture stops at existing
expired error-copy baselines after boundaries, thin pages and loading checks pass.
No check or baseline was weakened.

Local headless Edge at 1366x768 and 390x844 exercised the real rendered client
against fixture API responses: generate, progress, interrupted submission, exact
operation-ID/payload recovery, result refresh, unsaved draft preservation, saving
one teacher refinement while preserving other generated fields, and read-only
reflection. No page errors or horizontal overflow were observed. Screenshots were
inspected. This is browser/client verification with mocked transport, separate
from MySQL service tests; it is not a live-provider or production end-to-end claim.

Backend must precede this client. No migration is required. Rollback is a paired
code revert retaining teacher drafts, receipts, jobs, metadata and academic history.

Final frontend validation: 74 tests in 17 focused scheme/API suites pass. Scoped
ESLint passes. Backend architecture, Django checks and migration drift pass;
frontend architecture/type baseline limitations above remain unchanged.

Full lint reports the existing useAcademic.operationalScope.test.tsx render-side
assignment error only. Plugin boundaries pass. Workspace checks report existing
expired baselines and the existing admin/instructors finding; no exemptions were
added. Skipped job reasons use a collapsed disclosure with human lesson positions.

## Scheme detail usability correction (2026-12-12)

Week navigation and page-local secondary actions use existing bordered buttons,
with directional/current-week icons and mobile touch targets. Navigation, draft
protection and backend permissions remain authoritative. Skip results have one
informational owner: reasons group stable entry IDs into sets and repeated reason
sentences are removed from the general result detail. Distinct result/retry/failure
copy remains. Linked records do not imply completed delivery.

Blank projected reflections mount no lesson reflection section. One weekly notice
explains the canonical recording workflow. The selected-application projection
remains the only reflection source; schemes do not edit reflections.

Title failure had two paths: detail errors clear the fetched scheme, and Next
metadata can replace the DOM title while the provider's unchanged title dependency
prevents another write. Detail retains only the established title within the same
scheme/actor/organization/workspace generation. The existing title provider restores
its active title after head mutations and disconnects on cleanup. The detail hook
also rejects another scheme ID's stale data before its reset effect. No competing
title writer, request, cache, dependency or backend rule was introduced. Remote work
is unchanged; empty reflection DOM and duplicate notices are removed. Rollback is a
frontend revert preserving drafts, jobs, receipts and academic history.

Validation: 103 tests across 20 focused suites pass, including actual mounted
scheme/provider lifecycle and unaffected dashboard/project titles. Scoped ESLint
and diff checks pass. Full lint retains useAcademic.operationalScope.test.tsx's
existing render assignment error. Typecheck retains three generated route params
errors and the CBC reference-editor fixture cast. Architecture passes boundaries,
thin pages and loading then stops at expired error-copy baselines. Webpack compiles
successfully in 50 seconds then stops at the existing CBC outcomes/add params type.
No baseline or check was bypassed.

Local headless Edge with mocked API transport exercised generation, duplicate
results, interrupted submission/exact-command recovery, draft preservation, teacher
save and read-only reflection at 1366x768 and 390x844. Screenshots were inspected;
no page errors or horizontal overflow occurred. Browser title assertions passed
before/after generation, interrupted submission and recovery. Mounted tests cover
query/workspace/scheme transitions and route departure. Browser fixtures do not
establish live-provider or production end-to-end behavior. No production writes,
Phase 3 operations, merge or deployment were performed.

## Scheme lesson action footer (2026-12-12)

Expanded lesson editing now renders one Save changes/Cancel footer after the
content grid and any nonblank read-only reflection. The viewing action remains
near the top. Existing save, cancel, authorization and draft retention handlers
are preserved. Normal document order also puts actions after mobile stacked fields.

Validation: 18 focused scheme detail tests pass, including mounted footer order
with/without reflection, clean/dirty save enablement, cancellation, save payloads,
and retention after collapse. Scoped ESLint, boundary, thin-page, loading-copy and
diff checks pass. Typecheck fails at the three documented generated route params
errors and an unrelated CbcReferencePagesEditor test context cast. Error-copy
checks fail on existing violations and expired baselines. Rendered browser testing
was not performed. No contract or migration changes. That footer-only checkpoint changed no creation contracts. The creation planning
and restoration implementation is described below.

## Reviewed content planning and durable creation (2026-12-12)

The existing four steps remain: teaching context, calendar/load, content planning,
and review/generation. Step 3 starts with an inclusive server-resolved curriculum
range. Only after building that sequence does the adjustment editor appear.
Additions append rather than replace the range. Reordering, deliberate repeats,
compatible earlier-grade content and historical carry-forward remain available.
Changing a range proposes named removals and appended topics; intentional additions
and surviving pacing/order remain, with confirmation for meaningful changes.
Pacing/coverage/participation fields use progressive disclosure. Ordinary teachers
can accept suggested pacing without balancing dozens of fields or filling spare time.

One server contract supplies topic/week and lesson focus, available/planned time,
proposed carry-forward, flexible slots, assumptions and acceptance identity. Estimates
are explicitly suggestions because the catalogue has no structured official time
allocation field. Teacher estimates can span weeks. Over-capacity blocks need
explicit acceptance of suggested carry-forward; under-capacity plans leave visible
flexible time. Step 4 shows the original range and the exact ordered, adjusted plan
submitted, not an unconditional range masquerading as the submitted sequence.
Generation uses the accepted canonical sequence. Dependency changes invalidate
approval; fresh backend revalidation also fences changes after queue acceptance.

Creation uses the existing classroom draft store, keyed by actor, organization,
draft identity and route teaching context. Hydration completes before mounting form
initializers. The current step, context/classes/term/teacher, title, confirmed load,
duration, range, stable sequence edits, pacing result/approval and accepted job ID
survive refresh and return navigation. Recovered pacing is revalidated server-side
before retaining approval. Invalid dependencies preserve inputs and require correction.
Unavailable class selections remain visible as a correction rather than being
silently deleted. Workspace generation remounts the scoped workflow and fences late
responses. No credentials or learner data are stored.

Generation submission uses the existing protected-command adapter with a separate
scoped pending operation. An uncertain request is explicitly resolved with its exact
operation/payload; it is never automatically submitted again on mount. Accepted jobs
are recovered by ID and polled, with context fields locked while a command/job is
pending. Failed jobs can return to the preserved draft for deliberate review/retry.
Start over uses confirmation, and the form is cleared only after success or explicit
discard. Existing draft navigation/refresh protection applies. No system-wide draft
refactor or database migration is introduced. Existing reviewed revisions, applications,
lessons, reflections and evidence flows retain their owning services.

Validation: 111 focused tests across 21 scheme, typed adapter, protected-command and
draft suites passed, including mounted exact review/submission, Step 2/3/4 restoration,
Step 4 revalidation, refresh/return navigation, actor/workspace isolation, range
reconciliation, additions, planning failure/retry, approval invalidation, pending
operation remount recovery, accepted-job recovery, footer ordering/cancel/pending-save
failure and dirty collapse retention. Scoped ESLint passes. Full ESLint stops at an
unchanged useAcademic.operationalScope test render assignment. TypeScript reports
only the three generated route params errors and the unchanged CBC reference-editor
test context cast. Webpack production code compiled; the build then stopped at the
existing CBC outcomes/add route params type. Full architecture passes boundaries,
thin pages and loading checks before the existing error-copy/expired-baseline failure.
No baseline was weakened. No Codex browser/document session is connected, so actual
rendered narrow-layout, authenticated browser refresh and return navigation remain
unverified; mounted document-order tests do not claim browser visual verification.

Planning adds two deliberate HTTP reads in the ordinary flow: range expansion and
pacing. Restored reviewed pacing adds one fresh validation read; accepted-job recovery
uses existing job reads. Edits/device persistence add no HTTP requests and planning
makes no provider calls. Backend fixture SQL/payload/equivalence measurements are in
the owning backend document; no latency or production-capacity claim is made.
Deploy backend first. Rollback is a paired code revert retaining receipts, jobs and
academic history. No merge, deployment or production-data mutation was performed.


## Application export integration checkpoint (2026-12-12)

Detail downloads now send the selected application identity through the existing
hook and typed adapter, retaining blob/error and filename handling. When the
route omits application, the explicitly projected origin application is sent.
The backend authorizes selection and owns content/reflection isolation and order.
No UI redesign, model migration or teaching-history mutation is introduced.
Deploy the backend export contract first. This checkpoint does not complete
flexible-slot assignment or scheme/application lifecycle removal.

Validation: 24 focused adapter/detail tests and scoped ESLint pass. TypeScript
reports the four previously documented route-params/reference-editor test errors.
Architecture passes boundary, thin-page and loading checks, then fails existing
error-copy violations and expired baselines. No baseline was changed. Browser
and complete workflow verification remain unperformed.

The production build completed successfully (Turbopack). The separately run
TypeScript check above still failed; no type-check baseline was weakened.


## Flexible time and lifecycle actions (2026-12-12)

This supersedes the export-only checkpoint. Unfilled positions say Unallocated
teaching time with Assign content, link to canonical preparation with stable
application/entry/week context, and allow the provider's compatible content
choices. They do not display empty prepared-lesson fields. Filled positions show
the actual content/preparation and count as allocated planned capacity; extra
lessons remain separately labelled. Spare positions may remain unallocated.

More exposes Remove from this class, Delete scheme and Archive scheme using
server-owned capabilities and blocked reasons. Scope confirmations explain
retained records and shared/archive scope. The existing protected command store
retains operation/revision and exact application identity, fences workspace
changes, and offers explicit recovery for ambiguous outcomes, including when
a soft-deleted detail read returns not-found. No action automatically cancels
teaching, clears evidence or recreates an origin application. Server rejection
preserves local context and uses the existing page error surface.

Deploy backend migration schemes.0011 and its API first, then this client.
No new client reporting/state engine or redesign is introduced. Authenticated
rendered desktop/mobile action discovery remains unverified without a connected
browser; mounted tests do not establish visual or production verification.


Final client validation: 49 tests across six focused suites pass, including
flexible assignment navigation, selected downloads, durable lifecycle operation
remount/replay and workspace fences. Scoped ESLint and production build pass.
The separate TypeScript check reports the pre-existing CBC reference-editor test
context cast; full ESLint fails on the unchanged useAcademic.operationalScope
render-time assignment. Architecture passes boundary/pages/loading and then fails
existing error-copy violations and expired baselines. No baseline was weakened.
The backend owning document records fixture journey coverage and the unavailable
MySQL/browser verification. There was no merge, deployment or production repair.

The additional 17 canonical preparation component checks passed (66 focused
client tests across seven suites in total). Final workspace fencing includes
lifecycle completion navigation and page errors.


## Date-precise teaching capacity

Step 2 consumes the scoped backend capacity endpoint through the typed adapter
and query hook. Weekly explanations distinguish timetable capacity from
Estimated capacity. Optional weekday assumptions and estimated weekly corrections
are stored in the existing wizard draft and invalidate accepted pacing. Steps 3
and 4 display the same backend weekly explanation; generation revalidates the
signed plan. Calendar labels do not determine teaching availability.

Existing schemes offer Review calendar capacity followed by Apply reviewed
capacity. Preview identity, revision and operation ID fence changed inputs and
uncertain retries through the existing protected command. Entries and delivery
links remain intact; recovered capacity becomes flexible time. Backend must
precede frontend. No migration, deployment or Phase 3 infrastructure change is
part of this client update.


Capacity validation: 35 focused mounted/summary/review/detail tests and scoped
ESLint pass. Boundary, thin-page and loading checks pass. Full architecture
stops at the existing error-copy/expired-baseline violations. Separate TypeScript
reports the existing CBC reference-editor test context cast. Production build completed successfully after the review-preview refinement. No authenticated browser/mobile visual verification is claimed.

## Lifecycle branch merge verification (2026-12-16)

The merge of remote main into `feat/scheme-application-lifecycle` passes
TypeScript and the production build. The full frontend suite passes 1,655 tests;
two session-overview tests fail on missing router context, with their tests,
component and academic-options hook unchanged from the merged main. All 16
focused scheme API, session-form and scheme-detail checks pass.
Full lint reports 180 errors; sampled failing AuthContext, subject catalogue and
CreateSchemePage files match main. The aggregate architecture command stops on
existing error-copy findings and exceptions expired on 2026-10-31. These checks
were run without bypassing or extending their baselines.

## Retained recovery checkpoint (2026-12-16)

Schemes of Work exposes Currently used, Not currently used, Archived and All
retained plans through the existing usage query. All permitted terms explicitly
requests scope=all while retaining term/search controls. Historical terms keep
existing read-only rules. Removal retains the shared plan and returns to its
context-free detail. Unarchive uses the protected lifecycle adapter, receipt,
revision and workspace fences; it restores availability without activating any
class. Detail refetches after accepted lifecycle actions. Reapplication conflict
shows the server explanation and authorized current-scheme navigation.

Validation: typecheck, 120 focused scheme/API tests and production build pass.
Architecture passes boundaries/pages/loading, then stops on existing error-copy
findings and expired baselines. No gate was weakened. Backend checks and MySQL
coverage are recorded in its owning lifecycle document. No migration is needed;
deploy backend first. Authenticated browser verification remains unavailable. The mounted recovery
coverage and mixed-write checks described below supersede the partial checkpoint.

## Retained recovery final verification (2026-12-17)

Mounted list tests verify active/unused/archive query selection, all permitted
terms, preserved search and empty states. Mounted detail tests verify explicit
unarchive submission/refetch/shared navigation, occupied-target recovery links,
workspace-change clearing and explicit detached historical selection without
fallback to an active class. Class history has its own label; archived cards
are labelled as archived rather than unused. Empty retained/archive states
explain how to find earlier terms. Removal confirmation explicitly retains the
shared plan. Manual conflict/picker state resets on workspace generation change;
late failed applications cannot repopulate it.

Final focused command:
`npm run test -- --run app/plugins/schemes app/core/api/schemes.test.ts`
passes 124 tests across 23 suites. Adding the protected-command, generation,
review and preparation hook suites passes 132 tests across 27 suites. `npm run typecheck`, production `npm run build`
and scoped ESLint pass. Backend MySQL suites and race normalization are recorded
in its owning lifecycle document, including the initially exposed deadlock and
structured retry response. Aggregate frontend architecture retains existing
error-copy findings and expired October baselines; no gate was weakened.
Authenticated real-route, mobile/desktop visual and production-data verification
remain unperformed. No schema migration is required; deploy backend first.
Rollback retains receipts and academic history. No production data was modified.

Lifecycle receipt recovery also returns removal/unarchive to the retained shared
detail instead of hiding it in the default active list. The final MySQL run
passes 37 tests, including the legacy-origin-only authorization regression.
## Archive restoration correction (2026-12-18)

This supersedes the zero-reactivation unarchive checkpoints below. The backend
now projects SUSPENDED applications for shared archive withdrawal. Restore
reactivates eligible suspended applications in place and preserves detached rows;
an occupied responsibility blocks the whole restoration. Elapsed periods stay
read-only. Confirmation describes those effects, server conflicts expose the
authorized current-scheme link, and accepted/replayed commands refetch detail.
Only affected preparation/target queries in the current actor/workspace generation
are invalidated. Existing manual list state reloads on navigation. Class history
labels no longer claim inactive participation is academic history. The historical
API mode name remains compatible; temporal status comes from `is_historical`.
Deploy backend migration 0012 and backend code first. Legacy ambiguous historical
applications are not automatically reactivated; diagnostics and repair limits
live in the backend scheme-application lifecycle document.

Validation: `npm run typecheck`, scoped ESLint and production `npm run build`
pass. The focused scheme/API suite plus protected-command, generation, review,
preparation and lifecycle-invalidation hook suites pass 135 tests across 28
suites. The lifecycle hook test proves actor, workspace, generation, scheme and
affected application precision. Mounted tests cover suspended restore confirmation
and occupied-scheme navigation without success navigation on rejection. Aggregate
lint retains 180 existing errors; aggregate architecture stops at existing
error-copy findings and expired October baselines. No gate or baseline was changed.
Backend MySQL, concurrency, downstream tests, workload measurements and isolated
baseline failure reproduction are recorded in its owning lifecycle document.
Authenticated browser/mobile visual checks remain unperformed.

## Retained discovery and temporal presentation (2026-12-18)

Class matching uses authorized application associations and the selected usage
scope. Active views require ACTIVE; archived, unused and all views retain class
associations returned by the backend, including SUSPENDED, DETACHED and legacy
HISTORICAL rows. Origin metadata cannot establish participation. Both class
criteria must match the same application. Filtering preserves one shared scheme;
non-active list scopes expose retained class destinations on its existing card.
The backend still owns usage partitioning, academic scope and access.

Detail notices preserve read_only_reason and otherwise explain elapsed periods,
archive withdrawal, approved revisions, suspension or detachment from their
projected fields, with a neutral read-only fallback. Assistant temporal context
uses is_historical, independently of editing restrictions. The compatible API
application_mode=historical means explicit retained access, not elapsed time.
Legacy HISTORICAL application values are unchanged; no reconciliation is claimed.

No endpoints, remote state, mutation commands or invalidation boundaries changed.
Total work remains one existing list read plus one application scan per class
match, with no per-application fetches or duplicated cards. Rollback is a frontend
code revert; the corrected backend lifecycle contract remains required.

Validation: 139 tests across 25 suites pass, covering mounted list/detail,
application selection, review navigation, actor/workspace fencing, adapters and
targeted lifecycle invalidation. TypeScript, scoped ESLint, production build and
diff whitespace checks pass. Architecture passes boundaries, thin pages and
loading, then stops at existing error-copy findings and expired October baselines.
No baseline was changed. Browser/production visual verification was not performed.
## Discovery and application navigation correction (2026-12-18)

The retained-discovery regression coupled list inclusion to historical navigation.
`SchemeClassList.includeRetained` now controls visibility only. The existing
application-context module owns the navigation mode: ACTIVE on a non-archived,
non-historical scheme opens operationally; all other applications open explicit
`application_mode=historical` access. This rule consumes projected lifecycle,
never dates or list filters. Selection and the detail picker reuse it; explicit
history inspection remains available. Archived detail is read-only even without
an application. Approval, permissions and backend action capabilities still apply.

Mounted regressions follow card destinations into detail, check selected identity
and hook mode, review URLs and export invocation, and cover mixed active/detached
classes, filter switching, restoration, historical and archived plans and approval
restrictions. There are no added API requests, queries, jobs or dependencies:
work remains one local pass over authorized applications. Rollback is a frontend
revert; no lifecycle, schema or backend change is needed.

Validation: 148 tests in 24 focused suites pass with two bounded workers.
TypeScript, scoped ESLint, production build and whitespace validation pass. Architecture passes
boundaries, thin pages and loading, then stops at existing error-copy findings
and expired October baselines; no guard or baseline was changed. These mounted
tests do not claim authenticated browser or production verification.


## Scheme discovery action boundary (2026-12-18)

Scheme use labels are Assigned to classes, Not assigned to any class, Archived
schemes and All schemes. The existing active/unused/archived/all API values are
unchanged. All schemes aggregates authorized non-deleted schemes within the
independently selected academic scope; retention is not a lifecycle state.
Usage, class and subject selections now enter the URL and detail returnTo.
Browser navigation restores them, including cleared values. Historical class
links remain explicit, with a separate link to the shared plan.

Card and detail consume the additive server can_assign projection. This grants
entry to the existing assignment picker, not eligibility for any arbitrary
class. Target compatibility, staffing and conflicts remain projected by the
existing picker and independently validated atomically on submission. Historical
class contexts cannot assign; eligible shared-plan contexts can. Approved,
archived and academically blocked schemes do not expose assignment entry.
Week notes are disabled in read-only contexts; preparation requires a writable
active application. Existing lesson links remain available as View lesson.
Lifecycle success keeps shared detail and discovery returnTo after removal,
archive and restoration, with an explicit filter-change notice.

Validation: 153 focused scheme/API/lifecycle-hook tests pass; typecheck and
scoped component ESLint pass. Production build passes. Aggregate architecture
passes boundaries/pages/loading and stops at the existing error-copy findings
and expired October baselines; no baseline or gate changed. No authenticated
browser or production data verification is claimed. Deploy backend first;
rollback is a paired code revert preserving applications and receipts.


## Capability and lifecycle recovery closure (December 2026)

Content modification, assignment workflow entry and class-specific preparation
are separate capabilities. Detail `can_prepare` is projected for the selected
application using the same responsibility, lessons.prepare permission,
application status, academic term and compatibility guards as canonical entry
preparation. Calendar availability and entry-specific curriculum/revision checks
remain independent. Approval freezes shared content without blocking legitimate
teaching. Existing preparation links remain available under lesson authority.

Existing-scheme compatible target discovery now enforces assert_assignment_open,
as application mutation already does. Prospective generation discovery is unchanged.
The client requires explicit can_assign and an operational picker context before
fetching or submitting. Eligibility loss clears selections and closes the picker;
abort signals and separated enabled/disabled query state fence late responses.
Cached rows are hidden during fetching or errors. Application creation still
validates compatibility and responsibility conflicts atomically on the server.

Committed and recovered lifecycle responses share completion handling. Removal,
archive and restoration open shared detail without stale application IDs;
deletion returns to the validated discovery destination. Return filters survive
both paths. Existing global success toasts survive route changes; archive feedback
names the changed discovery filter. Receipts, retries and workspace fences remain
in the existing infrastructure.

Decision gate: reuse existing guards, query cancellation and toasts; add no schema,
lifecycle state, background job or alternate mutation pipeline. The additional
preparation capability check runs once for selected detail, not per entry. Tests
verify zero target calls while disabled and cancellation after revocation; no
production throughput or MySQL concurrency performance claim is made. Deploy the
backend before the frontend. Rollback is a paired code revert preserving history
and receipts.

Closure frontend validation: 170 tests across 29 suites pass, including picker
request cancellation, disabled submission, approval-independent preparation,
normal/recovered lifecycle navigation parity, return filters and protected-command
recovery. TypeScript, scoped ESLint and production build pass. Architecture
boundaries, thin pages, loading, plugin UI, platform and error channels pass.
The aggregate architecture check stops at existing error-copy violations and
expired baselines. The separately run workspace guard also reports expired
baselines and the unchanged admin/instructors route finding. No baseline was
modified. These are mounted component/domain tests, not authenticated browser E2E.

## Assignment picker initialization correction (2026-12-19)

Reference: `8cfdd5537652322958aa3fbe5f87446ca998333d`. The eligibility
cleanup consumed `share=1` and the requested class while detail was initially
null. Detail loading now suspends picker visibility, target discovery and
submission while preserving intent and preselection. Explicit denied capability,
historical/archive context, failed/missing detail or missing identity clears
intent and selections. Restoring authority after denial or Cancel requires a
new explicit action. Scope changes fence discovery immediately and clear manual
state before another scheme, workspace or actor can use it. Existing sharing
query keys, abort signals, compatibility validation and backend authority remain
the owners; no backend, cache store or assignment pipeline changed. Five damaged
middle-dot separators were restored as UTF-8.

Deferred API fixtures mount the real detail and sharing hooks. Coverage includes
initial loading, exactly one authorized discovery, requested class retention and
successful reassignment, denied/failed/missing/historical responses, revocation
with abort and late completion, selection clearing, restored authority, background
refresh, explicit cancellation, and both loading and authorized scope changes.
The initial fixture performs zero target/submission calls before authority;
authorized resolution performs one target call. Blocked fixtures perform zero
assignment calls. This measures local request work, not production capacity.

Validation: 176 tests pass across 28 scheme component/navigation, API, detail,
sharing, preparation, review and lifecycle suites. Scoped ESLint, TypeScript and
production build pass. Architecture passes boundaries, thin pages and loading,
then stops at existing error-copy violations/expired baselines. Separate plugin,
security-presentation and customer-platform guards pass; workspace guard reports
existing expired baselines and the unchanged admin/instructors finding. No guard
or baseline was bypassed. Rollback is a frontend commit revert; no migration or
backend rollout is needed. Authenticated browser verification was not performed.


## Application preparation and combined teaching lineage (2026-12-19)

Independent reflection preparation keeps the selected canonical curriculum
scope as delivery candidates while the backend reconciles preparation to the
exact application, teaching week and planned entry. The existing explicit
entry picker handles ambiguous candidates before any flexible/supplementary
allocation. The client does not choose entries by titles or outcome overlap.

Entry actions consume backend preparation ownership. Optional previous plans
appear under Previous preparation and teaching, separately from Prepare lesson;
opening one never adopts its delivery into the new application. A linked_session
projection opens the original combined lesson and creates no duplicate plan.
Weekly delivery labels consume the backend delivery_state, including partial
coverage, independently of preparation or session-status counts. Actual-outcome
confirmation continues to consume the server-projected candidate scope.

The existing session-change event now refreshes mounted scheme detail, as it
already refreshes term reviews. Its existing actor/workspace generation and
request sequence fences remain authoritative. No cache/state engine, query-key
partition, receipt flow, or role authorization was replaced. Mounted tests cover
prior provenance, original combined lesson navigation, partial-coverage wording,
and a late delivery response after workspace change. Existing assignment-detail
fixtures mock the additional event subscription without weakening their checks.

Validation: 195 focused tests across 27 suites pass. Expanded lesson/session/
scheme coverage passes 290 tests with two session-overview fixture failures;
both reproduce against an untouched archive of starting HEAD f1e07c2 (missing
usePathname in next/navigation mock). TypeScript and production build pass.
Scoped lint passes for the changed scheme types/hooks/components. Full lint has
180 errors, identical to untouched HEAD after path normalization; aggregate
architecture likewise reproduces identical error-copy violations/expired
baselines. Boundary, thin-page, loading, plugin, platform and error-channel
checks pass. No assertion, guard or baseline was weakened.

Deploy backend migration schemes.0013 and backend code before this frontend.
Backend decisions, complete validation, bounded query measurements, historical
backfill limits and reversal requirements live in
`../../schoolscope/server/docs/testing/scheme-lesson-lineage-audit.md`.
Authenticated production browser/mobile rendering and native PDF rendering were
not verified. No production repair, merge or deployment was performed.


## Final participation and historical teaching reads (2026-12-19)

Session detail consumes backend action_eligibility.change_participation. Adding
and unlinking classes require an explicit allowed response; the server's blocked
reason stays visible after recorded delivery while attribution/evidence/completion
are pending. Calendar time and IN_PROGRESS status do not imply eligibility.
The existing typed adapter and workspace-fenced session hook retain the complete
mutation response, so delivery confirmation updates the action immediately.

Cancelled secondary relationships retain audit history while releasing unused
entry preparation under the server's common occupancy predicate. Historical
lesson links, weekly scheme detail and term review use canonical server read
authority after class assignment revocation; the client does not recreate former
assignment grants. Backend deployment must precede this client. No schema or
local authority cache is added. Validation is recorded in the paired backend
`docs/testing/remaining-scheme-lineage-checkpoint.md`.
