# Classroom draft protection

## Phase 3 lesson-plan edit slice

The lesson-plan edit form stores dirty scalar sections, list sections and the
reference-page input in the existing actor/organization/plan draft scope.
Each deliberate save persists an immutable `operation_id`, exact content and
`content_revision` before transmission. A lost response leaves explicit retry
available even if the current form is invalid or the plan has become read-only.
Acknowledgment removes only the submitted field snapshot; later edits remain
local. Historical receipt responses trigger a live detail refresh. A changed
server field retains the local value and blocks another save until the teacher
reviews it; reference pages are treated as one field. The draft store's existing
50-draft account limit applies, and no generated binary or full API response is
stored. This slice does not yet cover creation, generation acceptance, scheme
editing or lifecycle command drafts.

CBC policy copies in the term setup screen persist one exact command per actor,
organization and destination term. Reuse and apply-to-scope carry the source
policy revision and a unique operation ID. An uncertain response leaves the
command available for explicit recovery; another copy is disabled until that
command is resolved. The backend still rechecks current policy authority and
returns historical receipt evidence before the screen refreshes live policy
state. This uses the existing classroom draft store and introduces no browser
background replay.

The CBC term policy plan uses a separate pending command for its term revision,
selected policy IDs and status. A changed selection cannot reuse an unresolved
operation ID; the term setup screen offers explicit recovery of the saved
selection before another save.

CBC official result publication now has an on-demand review on the result card.
The review reads the backend's current computation and snapshot versions. The
exact reviewed version set is persisted before submission. An uncertain
response offers explicit recovery of that command; successful acceptance
refreshes the current publication state. The UI reports the current snapshot
identity and does not treat an accepted retry as a second publication. The
server remains the authority for publication eligibility and corrections.

Current Phase 1 recovery uses one persisted pending command per scoped target.
Admission retries preserve the accepted learner identity, and practical upload
retries retain digest and metadata while requiring the user to reselect the
original binary after reload. Server authorization and current workspace scope
are checked on every attempt and replay; a historical response is followed by
an authoritative refresh. The frontend error-copy architecture gate still has
unresolved findings and expired migration entries, so this documentation does
not claim verification or deployment completion.

Learner admission now persists its operation ID and complete bounded form
content through the protected command adapter before the request. If the HTTP
result is uncertain, the create screen offers an explicit retry of that exact
admission even after reload; changed form values cannot replace the pending
operation. The server rechecks current admission authority before returning a
historical receipt.

CBC practical attachment commands persist only operation metadata, the file
name and size, its SHA-256 digest, owner, caption, and expected evidence
version. The file itself stays outside IndexedDB. An uncertain upload requires
the user to reselect the same file; the client checks its digest before
reusing the pending operation, and the server reauthorizes and checks it again.

Project evaluation commands persist the exact definition, task, group roster,
participant and learner lifecycle versions alongside the scores and operation
ID. A conflict leaves editor input intact while project queries refresh; the
next deliberate save constructs a new command from the refreshed context.
Receipt replay still reports historical evidence and is followed by a live
refresh. The backend migration for task and participant revisions must be
applied before this client is deployed.

The shared classroom draft foundation protects attendance, assessment-score
input, and assignment marking on the current device. All three adopted saves
use the backend shared mutation-consistency contract. MySQL and authorized
domain services remain authoritative.
The browser does not auto-submit, replay, or background-synchronize academic
writes.

## Decision record

The original verified gap was volatile component state: attendance replaced its state on
ordinary record refresh, score entry cleared every edit after a bulk response,
and neither workflow survived reload. The server already has transactional,
authorized bulk writes and relationship-complete mutation responses. Adding a
backend draft service, another database or polling would increase total work
without closing the local-loss gap. A later audit proved one remaining
attendance-specific race: a stale full register could overwrite newer committed
attendance, and an ambiguous response could repeat effects. The existing draft
store now persists an immutable pending attendance operation while the backend
provides durable receipts and a session-register revision.

The solution is one native IndexedDB foundation shared by both workflows. It
adds no runtime dependency, no network request, no polling loop, and no service
worker write behavior. Removing the hook and database is a bounded reversal;
server attendance receipts and revisions remain authoritative and unaffected.

## Shared contract

Draft identity is the tuple `user ID + organization ID + domain + record ID`.
Workspace generation fences mounted work but is deliberately absent from the
durable key so the same authorized user can restore after reload. A key is not a
security boundary. Hydration occurs only after authenticated record access has
mounted the workflow, and the server reauthorizes every eventual save.

The version-1 envelope stores only dirty editable fields. Each field stores its
base server value and local value, preserving property absence, explicit null,
and empty string. It does not store names, rosters, tokens, credentials,
permissions, capability snapshots, or complete API responses.

For each adopted workflow, the same scoped envelope may also contain one pending
operation: immutable operation ID, expected server register revision, exact
request content, submitted draft snapshot and creation time. It remains scoped
by user, organization, domain and target. It contains no authority snapshot;
every retry is reauthorized by the server.

The shared layer owns:

- the IndexedDB schema and version check;
- scoped keys, serialized/coalesced writes, local and storage revisions;
- compare-and-swap transactions and account-generation fences;
- hydration fencing, storage status, explicit discard, and unload/link warnings;
- the 50-unresolved-draft per-account device limit; and
- atomic account purge on explicit logout.

Edits update React state immediately. A 200 ms coalescing window reduces
keystroke transactions. The UI says that a draft is saved on the device only
after its IndexedDB transaction completes; unmount and `beforeunload` are never
the only persistence path. At the limit the next draft is refused and existing
work is retained—there is no oldest-draft eviction. Phase 1 does not silently
expire unresolved drafts.

IndexedDB unavailability, quota failure, malformed data, or an unsupported
domain payload leaves online saving and in-memory editing available. The UI
reports that device protection is unavailable. Incompatible stored work is not
deleted automatically.

## Domain ownership and reconciliation

Attendance owns status/notes, roster membership, completeness, mark-all, and
payload construction. It never changes unmarked input to present and constructs
the one bulk payload only from the current authorized roster.

Assessment score entry owns score/rubric/status/comment semantics, participation
eligibility, configuration validity, null-versus-omitted fields, and the existing
status/grade coupling. It remains sparse and uses the existing one-request bulk
entry path.

Both adapters perform field-level three-way reconciliation:

- a clean field follows the server because no local value is stored;
- server equal to base keeps the local edit;
- server equal to local removes the accepted edit;
- server different from base and local retains both and requires the user to
  choose `Use my draft` or discard;
- removed learners and invalid score/rubric configuration remain blocked and
  cannot be forced into an obsolete payload.

Read-only lifecycle changes never trigger submission. The local values remain
visible with a warning until the actor discards them or regains legitimate write
access.

Save captures a revisioned snapshot. A successful authoritative mutation
acknowledges only fields whose base/local pair still equals that snapshot, so a
newer edit remains dirty. Dashboard invalidation is detached from the academic
commit result: its failure is a refresh warning, not a failed attendance/score
write. A rejected or lost response retains the draft because the client cannot
know whether the server committed; the next authorized read reconciles before
another save.

Attendance save first persists the immutable pending operation to the existing
IndexedDB envelope. If persistence cannot be confirmed within the bounded wait,
no network mutation starts and the UI reports that protection is unavailable.
A connectivity failure, timeout, throttling response or server-side 5xx retains
the exact operation across reload because none proves that the transaction was
rejected. Pressing Save again retries the same ID, content and expected
revision; edits made meanwhile remain local but cannot be attached to that ID
or submitted ahead of it. Each user-initiated request remains bounded by the
normal API timeout, and the teacher can leave the page and resume later; there
is no timer, polling loop, service-worker write or automatic retry. A definitive
4xx rejection other than timeout/throttling retires only the pending operation
metadata and keeps the editable draft.

Every manual attempt, including a retry after a failed IndexedDB transaction,
performs a fresh CAS write and waits for that exact immutable operation before
sending. A rejected storage promise no longer poisons later deliberate writes.
The shared layer verifies that the operation ID and exact content in the
snapshot being persisted still match the domain request. All three adapters use
that check; none treats React state or a prior storage attempt as persistence
evidence. Each attempt also captures the current actor/organization/domain/
target generation and refuses to acknowledge a response after that authority
scope changes.
Pending resolution runs before live roster completeness, conflict and lifecycle
validation. An explicit Resolve pending save action remains available while
ordinary Save is disabled. The server still rechecks current authorization;
revocation cannot disclose a receipt or erase the editable draft.

Assessment score entry uses the same pending-operation lifecycle with its
domain-owned sparse payload and score-register revision. Individual assignment
review uses `assignment-marking` scoped to the assignment; instructor group-work
review uses `assignment-group-marking` scoped to the protected group target
while retaining the assignment marking revision boundary. This prevents an
always-mounted bulk-review adapter from competing with a group-review adapter
for one device key. One-submission saves, bulk marking and each group review
remain one HTTP mutation. No background replay, polling,
service-worker academic write or automatic network retry was added.
Focused adapter regressions cover storage failure followed by deliberate retry
and exact pending-operation restoration after reload for attendance, assessment
scores and assignment marking.

A receipt replay is historical evidence and is never applied as current session
state. The session hook refreshes authoritative detail before updating the
screen, so a late replay cannot regress a later correction or lifecycle change.
After success, acknowledgment removes only the submitted base/local pairs and
preserves newer edits.

For `attendance_revision_conflict`, pending operation metadata is cleared only
because the server definitively rejected that new operation. The hook refreshes
the coherent register snapshot, then the existing three-way reconciliation
keeps non-conflicting local fields, accepts already-applied values, and marks
only true server/base/local divergence or removed/invalid rows for review. Any
later save uses a new operation ID and the refreshed server revision. There is
no unbounded automatic conflict retry.

## Multiple tabs and lifecycle

The minimal multi-tab policy is transactional conflict reporting. Every write
and delete checks the last observed storage revision in the same IndexedDB
transaction. A stale editor cannot replace or delete the newer device draft.
The conflicted tab keeps its in-memory input and asks the user to reload/review
rather than using silent last-writer-wins behavior.

Workspace switching remounts the workflow and detaches the old scope. Scope and
generation checks reject late hydration. Explicit logout clears authority and
navigates immediately, while draft purge runs without delaying that path. Purge
increments an account fence and deletes that account's drafts in one
transaction, so an outstanding old write cannot recreate them. Failure is
reported as unconfirmed erasure; the client does not claim secure deletion.
Connection loss and transient authentication/network failure do not purge.

Drafts are ordinary same-origin IndexedDB data. They are not encrypted and do
not protect against same-origin script execution or a person with access to the
same browser profile.

## Evidence and limits

The request graph is unchanged:

| Operation | Added HTTP requests | Academic save requests |
| --- | ---: | ---: |
| Edit, persist, hydrate, reconcile | 0 | 0 |
| Save attendance | 0 | 1 protected bulk request |
| Save assessment scores | 0 | 1 protected bulk request |
| Save individual/simple-group assignment marking | 0 | 1 protected bulk-review request |
| Save instructor group-work review | 0 | 1 protected group-review request |

UTF-8 JSON measurements use synthetic version-1 envelopes with two dirty fields
per row. They measure serialized input size, not IndexedDB allocation, browser
quota, encryption, compression, or production rosters.

| Dirty rows | Attendance envelope | Score envelope |
| ---: | ---: | ---: |
| 30 | 2,761 bytes | 2,835 bytes |
| 60 | 5,312 bytes | 5,446 bytes |
| 100 | 8,713 bytes | 8,927 bytes |

Interaction state changes are synchronous React updates. Device writes begin
after the documented 200 ms coalescing window and are acknowledged only after
transaction completion. No authenticated browser fixture or low-end device was
available in this checkout, so no IndexedDB latency, reload UX, offline cold
start, or low-end performance claim is made. The production build and
deterministic memory-driver tests validate code paths, not browser storage speed.

## Attendance request and work measurements

Attendance remains one deliberate user save and one bulk HTTP request for 30,
60 or 100 learners. Editing, persistence, reload restoration and reconciliation
add zero HTTP requests. Backend MySQL query, changed-row and event measurements
are recorded in `schoolscope/server/docs/mutation-consistency.md`; the client
does not introduce per-learner requests or background academic writes.

## Rollout and explicit limitations

The backend migration and protected endpoint must deploy before this frontend.
Missing operation/revision metadata fails closed; there is no temporary client
bypass. Reverse frontend and backend code as one compatible pair. Do not drop
retained receipts or revision columns as an emergency rollback because schema
migrations are forward-only.

The shared draft layer still does not provide offline login, guaranteed
cold-start workspace access, background replay, permanent storage or cross-device
draft synchronization. Attendance now prevents a stale protected write at the
server and recognizes accepted retries for the published receipt horizon.
Assessment-score and individual/group-assignment drafts use the same server
revision/receipt contract.
The service worker continues to bypass API writes. IndexedDB remains same-origin
local storage and hard browser-data deletion can remove unresolved operation
metadata. If the user has lost both local metadata and the response, they must
refresh server state rather than invent or reuse an operation ID.


## Phase 1 command recovery

Project evaluation and class observation, lesson reflection, CBC evidence entry, learner placement,
and class-subject membership reuse classroom draft persistence. The command
adapter stores a scoped immutable request with its operation ID and expected
revision or revision map. Resolution is explicit and confirms the exact
snapshot is durable before each attempt. It checks workspace authority before
dispatch and after the response. A rejected request from a previous workspace
cannot clear the current workspace's pending operation.

These command adapters preserve submitted content. Field-level reconciliation
continues to belong to the register workflows that support it. For transitions,
review live state before creating a competing command. The backend coverage matrix documents the remaining project configuration and
alternate placement work. Lesson generation saves selected follow-ups through
the command adapter before requesting generation. The pending action opens the
existing lesson plan after recovery so the teacher can review it.

The CBC class-performance page shares a pending command key for confirmation
and source linking within a class subject and learning outcome. It offers the
current lesson's evidence for the selected learner and the class subject's
existing assignment or assessment list. Only the first page of paginated
source results is shown. A confirmation saves both the selected follow-up
revision and the version of the evidence that was reviewed.
Resolve pending save is available independently of
the selected row, source, closing evidence and follow-up status. The hook
discards mutation response data and refreshes the live list after acceptance,
including replay. If the refresh fails, the list exposes its own retry and
blocks a new command until it reloads. A revision conflict leaves the
selections intact and requires a successful refresh of follow-ups and lesson
evidence before another attempt.
When recovering after reload, the page restores the submitted selections if
the user has made no newer edits.

The recheck flag displays alongside the affected follow-up. The available
backend commands provide no dedicated reopen or recheck acknowledgment.
Practical attachment upload continues through its current multipart workflow
and has no durable pending file transfer in this adapter. Persisted command
metadata does not preserve file bytes. If the binary is unavailable after a
reload, the teacher must select the file again before an upload can resume.

The focused CBC, shared draft and protected-command test run passed 85 tests.
It includes lost-response and reload tests for both follow-up operations and
checks that a definitive conflict preserves the recovered or newer input. The
broader frontend regression run passed 269 of 271 tests and reported two
existing assessment source assertions, one for the workspace governance helper
and one for score-save refetches. The architecture command reports the existing
settings-to-timetable plugin import at its first check. Type checking, lint,
and the production build passed.

The class-subject roster exposes pending membership recovery even if its
roster read fails. New enroll and remove actions wait for the earlier command
to finish or be definitively rejected. Successful recovery refreshes the
roster and affected learner queries. The cohort-level roster is read-only.
The unused cohort-level bulk hooks and API adapters were removed when those
backend actions began requiring operation IDs and learner revision maps.

In this continuation, 96 regression tests across 18 frontend files passed.
The focused subject roster run passed three source assertions and reported
one pre-existing stale governance helper assertion. Typecheck, changed-file
lint and the production build passed. The architecture command still stops
at the settings import from the timetable plugin.

### Continued frontend verification (2026-12-04)

The full frontend suite passes 1,460 tests across 285 files with two workers.
Typecheck, lint and the production build pass. Accepted new assessment score
saves apply the returned score revision and score rows without another detail
or score-list request. Historical pending-operation recovery and definitive
revision conflicts still refresh live state before reconciliation. Assessment
creation displays a persistent foreground error beside its submit action.

The settings-to-timetable import check has been addressed by the plugin
registration path. The architecture chain now reaches the error-copy gate,
which fails on expired baseline entries and existing error presentation
findings. No baseline date was extended. The synthetic checker test fixtures
use a relative future date to exercise count-growth behavior without changing
the product baseline.

### Phase 2 policy and assignment commands (2026-12-04)

The grade-policy form uses `useProtectedCommand` with the `grade-policy`
draft domain. It persists submitted values, operation ID and policy revision
before the HTTP request. An uncertain response can be resolved after reload.
Newer in-flight field edits remain in the form and the accepted revision
becomes the base for the next save.

The assignment create, edit and issue modals use separate
`assignment-authoring-create`, `assignment-authoring` and
`assignment-audience` draft domains. The create and issue commands include a stable
legacy client mutation ID alongside its durable operation ID so reload retry
has identical content. Each modal exposes explicit pending recovery. The
backend returns authoring, audience and marking revisions independently.

The CBC report-policy adapter carries policy revision for edits and an
operation ID for creates. The policy form and term-plan section persist exact
pending commands through shared protected-command draft storage. The term-plan
section also protects policy reuse and scope application commands; those
routes still need focused concurrent activation coverage.

The CBC result view mounts an official publication panel. It obtains a
server-authorized publication review before showing controls, persists the
operation ID and reviewed source, assessment and snapshot versions before a
request, and offers pending recovery after an uncertain response. After an
accepted save or replay it refreshes current publication state instead of
presenting a historical receipt as current. Publication is synchronous: a
successful response identifies an official snapshot, not a background job.
