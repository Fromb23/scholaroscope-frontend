# Academic-year transition client contract

Academic setup actions consume backend transition eligibility, including absence
of an eligible earlier source. Start copy identifies the destination: “Transition
learners into this year”. Saved progress/results remain accessible independently
of start eligibility. Protected deletion copy remains separate.

CBC subject management uses canonical self-managed workspace semantics for “Your
teaching subjects” copy. The backend summary owns readiness; compulsory offering
completeness remains institutional policy. The panel remounts on organization,
actor, generation or cohort changes to prevent manual state crossing contexts.

## Operational-context integration matrix

`academicOptionScope` is the shared navigation contract; year-backed backend
collections intersect its year, term and curriculum parameters. Explicit scope
is retained. Unselected teaching/browsing uses current scope; setup may retain
all years. Current scope never falls back to an earlier year. The scope hook
clears URL children after parent/workspace changes and revalidates class and
class-subject identities against scoped option queries. Query identity includes
organization, actor, operating context and workspace generation.

| Surface | Hook / API | Effective option scope | Status |
| --- | --- | --- | --- |
| AcademicOverviewPage | useCohorts / cohorts | Current or explicit navigation | IMPLEMENTED |
| AdminCohortsPageContent | usePersistedFilters + useCohorts | Explicit selected year/curriculum, including planning | IMPLEMENTED |
| InstructorMyCohortsPageContent | useInstructorMyCohorts / teaching load | Canonical year IDs; historical selection retained | IMPLEMENTED |
| AssignSubjectToCohortModal | useCohorts | Setup year + subject curriculum | IMPLEMENTED |
| GuidedCohortSetupModal | useCohorts | Setup year + source level | IMPLEMENTED |
| AcademicYearTransitionModal | useCohorts | Explicit destination year retained | IMPLEMENTED |
| TermsPage | useTerms | Explicit selected historical/planning year retained | IMPLEMENTED |
| AssessmentsOverview | useCohorts | Selected term or current | IMPLEMENTED |
| CreateAssessmentPage | useCohorts + scoped teaching load + lifecycle context | Current class/year; scoped readiness disables new work | IMPLEMENTED |
| EditAssessmentPage | useCohorts | Explicit navigation scope; existing target retained | IMPLEMENTED |
| AssignmentCreateModal | useTerms | Target class year | IMPLEMENTED |
| Assignment recipients/groups | owning class/assignment API | Persisted assignment context and year guard | IMPLEMENTED |
| LearnersPage | usePersistedFilters + useCohorts | Current or explicitly browsed year/curriculum | IMPLEMENTED |
| NewLearnerPage | useCohorts | Current or explicit planning year | IMPLEMENTED |
| LearnerDetailPage placement | useCohorts, management-enabled | Explicit setup scope; ordinary teacher never loads management options | IMPLEMENTED |
| GenerateLessonPlanPage | scoped teaching load + lifecycle context | Current assigned class and backend term | IMPLEMENTED |
| LessonPlansPage | useCohorts | Selected term or current | IMPLEMENTED |
| LessonPlanComplianceOverview | useCohorts | Explicit term or current | IMPLEMENTED |
| SessionForm | current-year cohorts + scoped teaching load | Current operational class | IMPLEMENTED |
| SessionsOverview, both loaders | useCohorts | Explicit term or current | IMPLEMENTED |
| AttendanceReportPage | useCohorts | Explicit historical term retained | IMPLEMENTED |
| CohortsReportPage | useCohorts | Explicit historical term retained | IMPLEMENTED |
| GradePoliciesPageClient / GradePolicyDetailPage | useCohorts / class subjects | Explicit setup scope | IMPLEMENTED |
| CBC browser / progress / strand progress | scoped cohorts + CBC instructor context | Current or explicit year/term | IMPLEMENTED |
| CBC teaching selectors | CBC teaching-load API | Canonical year IDs and effective-current projection | IMPLEMENTED |
| CbcReportPoliciesPage / CbcReportPolicyDetailPage | useCohorts | Explicit setup/historical scope retained | IMPLEMENTED |
| CambridgeOfferingCohortsPage | useCohorts | Explicit setup scope retained | IMPLEMENTED |
| ProjectsPage | useProjectWorkspaces | Current or explicit historical scope | IMPLEMENTED |
| ProjectCataloguePage | useProjectCatalogue | Current or explicit destination scope; official eligibility still applies | IMPLEMENTED |
| ProjectStreamSelectionPage / OfficialProjectRegistration | persisted definition and authorized targets | Exact definition/target scope, never a historical-class substitute | IMPLEMENTED |
| CreateSchemePage | scoped teaching load + lifecycle context | Current authorized class/year/term | IMPLEMENTED |
| SchemesPage / SchemeComplianceOverview | useCohorts | Explicit term or current | IMPLEMENTED |

Verification: the shared option/filter contracts and projection boundaries pass
22 focused frontend cases; the additional runtime query regression passes after
switching organization, actor, year and generation while an older response is
still pending. The combined nine-file run passed 35 tests. MySQL verifies current
and future class/subject option scopes and rejection of conflicting year/term
parents. TypeScript passes. These are contract/integration regressions, not a
claim of browser E2E coverage for every screen in this matrix.

Shared operational request parameters preserve explicit `academic_year` or
`academic_year_id` selection without injecting `scope=current`. Explicit scope
still applies when supplied. Backend term-backed collections intersect year,
term and scope, so a stale term cannot return records from another selected
year. Unselected workflows retain the existing current default. Covered by
`app/core/lib/academicScope.test.ts` and backend lifecycle-scoping regressions.
The subsequent groundwork renders backend readiness blockers in the shared
lifecycle presentation, partitions lifecycle queries by actor, operating context
and workspace generation, adds explicit CBC content-source selection, and allows
an ordered scheme sequence with coverage declarations and deferral. Content
source changes clear dependent selectors; mounting an existing lesson preserves
its saved outcomes. Stream options show backend eligibility reasons and existing
scheme navigation. The backend rechecks write eligibility.

This does not yet migrate all selector consumers or close evidence continuity and
reviewed adaptive revision workflows. The backend recovery runbook contains the
in-progress coverage matrix and migration requirements. Do not describe these
changes as completion of the three post-rollover gaps.

Groundwork validation (2026-12-10): TypeScript, full ESLint, nine focused
scope/readiness tests, boundary, thin-page and loading-copy checks passed. The
error-copy check fails on expired baseline entries. The one production build
attempt fails because Turbopack rejects the existing external node_modules
junction. Neither the baselines nor the dependency layout was changed.

Explicit-year correction validation (2026-12-10): all 5 focused scope tests and
TypeScript passed. Architecture checks passed boundaries, thin pages and loading
copy, then failed the existing error-copy/expired-baseline checks. The single
production build attempt failed because Turbopack rejects this worktree's
external node_modules junction. No dependency or baseline changes were made.

The Years page renders the backend-projected `transition_eligibility`; it does
not infer eligibility from a display name or from future dates. Actors must hold
all three exact capabilities used by the backend: `academic.years.manage`,
`academic.cohorts.manage_setup`, and `learners.manage_placement`.

An eligible future year opens preparation mode. An effectively current year
opens current-transition mode and shows the backend-selected effective date.
Ended years cannot execute new work, but their saved results remain openable.
When execution is unavailable, the backend reason is shown next to the action.

Opening the modal always retrieves destination-scoped persisted transitions.
Completed items remain results, retryable items may resume, and stale or other
non-retryable items require a new preview and confirmation. The execute command
is persisted under the actor, organization, and destination year before
submission. It includes an operation ID and the reviewed digest as its expected
revision. After an uncertain response, the client offers explicit recovery of
that exact command. Editing a plan does not repurpose its pending operation ID.
An accepted transition may still have unfinished or blocked items.

The modal is a three-step bulk-defaults-and-exceptions workflow:

1. **Progression** groups compatible source cohorts by curriculum level and
   backend progression result. An administrator applies promotion to an exact
   group or cohort, reviews structural carry independently, and configures
   intake. Bulk actions preserve individual exceptions, explicit destination
   mappings and manually entered curriculum configuration. Valid inherited
   pathway, track and combination settings render as compact backend-resolved
   summaries; controls stay collapsed behind **Change** and omitted request
   configuration continues to mean inheritance. Missing or incompatible
   settings expose the controls with the backend blocker instead of inventing a
   client-side default.
2. **Exceptions** searches the backend-resolved learner population on demand in
   bounded pages. Only exceptions are editable; removing one restores the
   applicable cohort or group default. Staffing is summarized rather than
   rendered as one mandatory teacher control per assignment.
3. **Confirm** retrieves a fresh preview, displays backend-resolved cohort,
   learner, intake and staffing counts, requires an explicit confirmation, and
   executes only the reviewed digest. Blocking conflicts disable execution.

Decision precedence is individual exception, cohort default, then selected
group default. The initial preview contains counts rather than every learner
identity, so opening the modal stays bounded. Editing, bulk application,
learner review and preview do not mutate academic records.

Any plan edit makes the last summary and blockers out of date. The administrator
uses **Review changes** to obtain current backend counts. A response from an
older review cannot replace a newer review or move the workflow after edits or
unmount. The review is also bound to the destination year and curriculum. Repeated
blockers are grouped by issue across affected cohorts, with an action that opens
and focuses the matching progression, subject, or staffing controls. Incomplete
or conflicting curriculum policy requires setup review and cannot be
acknowledged as a subject omission. Subject registration readiness has its own
acknowledgment and does not imply registration has been completed.

Changing organization, actor, operating context, workspace generation or the
destination year remounts the review view and clears its local remote/manual
state. In-flight responses from the old view are ignored. Every new review
clears final confirmation immediately; a failed refresh cannot leave a former
confirmation executable. Pending protected commands remain owned by the existing
persisted command-recovery hook.

## Sustainability and request profile

The verified gap was transfer and rendering of one editable control per learner;
the existing coordinator and atomic item services already owned the academic
rules. The change therefore extends their request projection instead of adding a
second transition engine or client-side rule resolver.

Opening the workflow issues one compact preview request after persisted results
are checked. It returns one row per cohort/intake plus aggregate counts, not the
learner identities held in the internal reviewed plan. Learner review is
explicit and returns at most 25 rows per request in the current client (the
backend caps a page at 100). Preview refresh and execution remain one request
each. Failure leaves the editing request intact; execution still uses persisted
digest recovery, item retry and stale-plan re-review. The extension can be
reversed by returning to explicit learner decisions because execution continues
to consume the same fully resolved per-item plan and provenance.

Existing proven rollovers, other compatible destination cohorts, repeat
destinations, and existing intake cohorts require explicit selection or
confirmation. The UI reports existing intake learner counts and never treats an
occupied cohort as empty. Terms and calendar configuration are read-only
context in this workflow.

Each non-terminal source cohort has an explicit structural carry decision.
Carrying structure is independent of learner decisions and applies to empty
cohorts; it continues the reviewed cohort, compatible subjects, and eligible
teaching assignments. Choosing not to carry creates none of that progressing
structure and does not turn the source into a new-intake request. Terminal
levels cannot be given an invented higher destination.

For an existing destination, the backend projects current staffing, proposed
inheritance, skipped targets, and history confidence. The administrator must
explicitly confirm inheritance into reviewed vacant targets. Existing or
replacement teachers and assignments removed after earlier inheritance are
preserved. Where legacy plugin history cannot distinguish a never-staffed target
from an intentionally vacant target, the UI labels the ambiguity and requires
the same explicit review; it never silently restores access.

An explicitly mapped existing destination also keeps its established curriculum
configuration. The client displays the backend's preserved summary and does not
resend empty defaults that could suppress inheritance or overwrite that profile.

## Deferred subject setup

ICT Skills is a common learning provision provided across pathways. The backend
classifies its existing canonical profile separately from core areas and elective
combinations. Missing school registration appears under pending setup with the
existing registration and deferred-completion controls. It never requires an
omission merely because a combination does not list it. Existing omission
acknowledgements cannot select subjects to drop: the refreshed backend plan
determines carryover. Policy changes require a fresh preview and explicit final
confirmation; unresolved identity or policy stays blocked for configuration review.

The review separates compatible registered subjects, compatible subjects
awaiting workspace registration, and genuine mapping/policy conflicts. Pending
registration uses its own acknowledgement; it is not shown under the
incompatible-subject omission confirmation. Mapping and policy conflicts show
the affected source subject and the backend-provided curriculum-review reason;
an unresolved destination identity is never labelled as pending registration.
Confirm displays the canonical destination subject, affected reviewed learners
and eligible source teachers.

Progression results remain complete and reloadable even while subject readiness
is `PENDING_SETUP` (for example, “Rollover completed · 4 subjects awaiting
setup”). Results include **Complete pending subject setup**, link to the existing
curriculum registration surface, refresh availability, expandable item details,
and a digest-bound completion preview. Completion never replays progression.
The client shows the backend effective date and current exclusions for learners
or staffing, then requires explicit confirmation before completing available
items through the typed academic API/hook path.


## Asynchronous execution

Acceptance saves the transition and returns its identity before cohorts finish.
The modal shows accepted work separately from completion and reloads persisted
results with backoff from 1.5 seconds to a maximum of 15 seconds. Terminal results
stop polling. Modal closure, actor/workspace generation changes and logout cancel
the active poll; late responses cannot restore the old view. Result query keys
include organization, actor and workspace generation. Recovery retries the exact
saved command until acceptance is acknowledged, then resumes the existing
transition identity. Subject registration remains a separate reconciliation step.

Backend operation and read-only inspection commands are documented in
`schoolscope/server/docs/academic-year-execution-recovery.md` in the backend repo.


Validation on 2026-12-10: 17 focused modal/protected-command tests passed,
including accepted progress and terminal/closure/workspace polling boundaries.
Full ESLint and TypeScript checks passed, including typecheck after the build
attempt. The architecture chain remains blocked by existing expired error
baselines; no baseline was changed. The single production build attempt was
blocked by Turbopack rejecting the worktree's existing external node_modules
junction. Dependencies and the Phase 3 checkout were left untouched.

Accepted commands invalidate transition results. Other academic data refreshes
when persisted completed-cohort counts advance, with actor and workspace
identity included in transition cache keys. Temporary progress refresh failures
leave the saved transition visible and retry automatically.


## Contextual pending subject registration

Pending cards place registration beside cancellation. Cancellation opens within
the selected card, focuses and scrolls its required reason, retains per-item
input on failure, and requires explicit confirmation. Keep pending restores
trigger focus. Successful cancellation invalidates year readiness as well as
transition and pending counts. Existing cancellation rules remain authoritative.

Registration uses the existing catalogue offer mutation and matches fresh pending
records to catalogue source, canonical profile ID and level. A persistent banner
identifies the destination and stream; already offered subjects cannot be offered
again through this context. Saving returns without executing deferred setup.
The return URL carries year, transition and pending IDs, partitioned by actor and
organization; no session storage or preview is persisted. Workspace-generation
remount and API response rejection continue to own stale-state isolation. Refresh
and back/forward retain URL context and reload backend availability. Invalid
return targets use the years summary. Resolved/unavailable records show recovery
copy. Completion still requires a fresh preview and explicit confirmation.

Audit: the gap was lost navigation identity and a cancellation form outside the
selected card. Reusing pending queries and catalogue registration adds no new
backend endpoint or rule engine. Contextual catalogue entry adds the existing
pending/results reads; return reuses the normal transition reads. No production
capacity claim is made. Pending cancellation/completion endpoints currently have
no protected-command envelope; this change preserves that existing contract and
does not alter transition command recovery.

Validation: 44 focused tests passed; scoped ESLint passed. Architecture boundaries,
thin pages and loading copy passed; the chain then stopped at existing error-copy
violations and expired baselines. No baseline or dependency layout was changed.

Final scoped run: 52 tests across seven files passed. TypeScript passed. The
production build failed because Turbopack rejects the existing node_modules
junction outside this worktree root. Backend behavior is unchanged; no backend
commit or backend mutation test changes are required. Focus/scroll coverage uses
React node mocks rather than a browser layout runner.

## Class-subject readiness

CBC cohort detail and subject modal render the same server readiness policy.
Self-managed workspaces use teaching-subject copy and choose the subjects they
teach; institutional required-subject guidance remains. Add/remove reloads the
allowed-subject snapshot and awaits the parent cohort/detail subject refresh.
No optimistic readiness, URL changes, draft clearing or additional cache is used.

Validation: focused rendering/mutation tests and mobile cohort guard pass.
Desktop/mobile wrapping uses existing responsive containers; no browser visual
inspection was available. TypeScript remains blocked by the unrelated
CbcReferencePagesEditor.test.tsx context cast; workspace guard reports existing
expired baselines and admin instructor copy.
