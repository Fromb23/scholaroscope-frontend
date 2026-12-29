# Frontend Action Surfaces

Scholaroscope is mobile-first. Any user action that can load, validate, block, fail, or succeed must keep that state in the active foreground UI the user is working in.

## Principle

Every user action needs an active foreground surface. Loading, validation, warning, blocked, progress, success, and error states for that action stay inside that surface until the user closes it or intentionally clears it.

Do not duplicate active action errors into page-level banners while a modal, sheet, row editor, or action panel is open.

## Page Banners

Use page-level `ErrorBanner` or `AppErrorBanner` for page-load and background context failures, such as:

- Initial page data failed to load.
- A passive readiness refresh failed while no action surface is open.
- A route-level permission or network state blocks the whole page.

Do not use page-level banners for submit, save, compute, prepare, or apply errors from an active modal, sheet, form footer, row editor, or action panel.

## Action Sheet State

Use `ResponsiveActionSheet` for foreground actions that need mobile bottom-sheet and desktop modal/panel behavior. Put action state inside it with:

- `ActionStateBanner` for info, warning, blocked, loading, success, and error messages.
- `ActionProgress` for long-running jobs.

Foreground action errors are persistent by default with `ActionStateBanner`. Avoid `autoDismissMs` for blocking form or action errors. Action success also stays inside the foreground sheet until the user closes it or intentionally starts/resets another action. Background pages may refresh silently, but they should not be the first place a create, update, reset, compute, prepare, or assignment success appears.

When an action is actively saving, computing, or preparing, pass `closeDisabled` or an equivalent local guard so escape and close buttons cannot drop the foreground state accidentally. Backdrop dismissal is opt-in only; active action surfaces should be closed through X, Cancel, Close, Done, or an explicit action button.

## Mobile Behavior

On mobile, `ResponsiveActionSheet` renders as a bottom sheet with:

- Portal mounting to `document.body` so parent layout and stacking contexts cannot constrain the sheet.
- Dimmed scrim.
- Inactive, inert-feeling background with body/document scroll locked and restored on close.
- Full viewport width; the sheet touches the left and right screen edges.
- Rounded top corners.
- Drag handle with downward drag-to-dismiss when closing is allowed.
- Background wheel/touch/pointer scroll blocked outside the sheet body.
- Internal vertical scroll.
- Preserved internal horizontal overflow for wide/content-heavy sheets.
- Sticky footer.

On desktop, the same component renders as a centered modal by default, or as a panel with `desktopMode="panel"`.
`ActionMenu` keeps its desktop dropdown behavior and renders the same actions in a mobile `ResponsiveActionSheet`.

The learner profile groups authorized lifecycle actions in `ActionMenu` and keeps
permanent deletion behind the existing eligibility review modal. Profile tabs
retain `section` deep links and use the selected tab to enable detailed
attendance, report, assessment and subject requests. The header assessment
action can request open assessments from any tab; the learner detail projection
continues to govern which personal fields are rendered.

## Current Examples

- `/reports/compute`: `ComputeReportsSheet` owns queued, SSE progress, polling fallback, blocked, error, and success states for official report computation.
- `/reports/compute` and `/reports/policies/cbc`: `ReportPrepareTermSheet` owns term preparation, recommendations, conflicts, apply progress, and apply errors.
- `app/components/ui/Modal.tsx`: existing modal callers use the responsive action surface, preserving desktop behavior while becoming bottom sheets on mobile.
- `AssignmentCreateModal`: assignment form errors, policy guidance, practice-only warnings, disabled reasons, and save state remain in the modal sheet; the mobile footer keeps Cancel/Create visible.
- `/assessments/new`: critical create errors, policy guidance errors, all-components-created messages, and submit-disabled reasons render in the active form area and near the submit action.
- `/academic/years`: `AcademicYearTransitionModal` owns source selection,
  grouped progression defaults, curriculum/teacher compatibility review,
  on-demand learner exceptions, intake configuration, fresh summary,
  confirmation, per-item outcomes, and retryable resume state. It does not
  render the full learner roster on opening. It keeps year activation and
  source-year closure as separate actions and explains which historical
  teaching records are never copied.

## Guard

Run:

```bash
npm run check:error-placement
```

The guard keeps the existing duplicate-banner baseline and also checks the highest-value foreground action flows so active action state does not move back to page-level banners.

## Server-Owned Report Exports

The browser must not calculate, construct, or print exported report documents.
Frontend code may select a report, filters, and an allowed format, then request a
server file and download the returned blob. It must not build XLSX workbooks,
CSV strings, PDF content, printable HTML, or transform rendered tables into
files.

The single frontend format policy lives in `app/core/reportExportPolicy.ts` and
drives `ReportExportButtons`. The server remains the final authority and may
reject any unsupported report type/format combination.

Use these pathways:

- `app/core/hooks/reports/useReportExport.ts` for report file actions.
- `app/core/api/reporting.ts` for report endpoints with `responseType: 'blob'`.
- `app/core/api/downloads.ts` for `Content-Disposition` filename parsing,
  normalized blob errors, temporary object URL download, and URL revocation.

CSV is not a user-facing export format. Scheme of work DOCX is the only Word
document exception and remains a server-generated file. Learner roster exports
are server XLSX files, not client-generated spreadsheets.

The architecture guard `npm run check:report-surface` rejects imports from
deleted browser export utilities, direct `xlsx` imports, `window.print` export
paths, `ExportModal`, CSV export actions, and CSV filenames in application code.

## Public Landing Page

The public landing page keeps `PublicHeader`, `PublicThemeToggle`, global theme
tokens, responsive breakpoints, and authenticated redirect behavior. Its message
hierarchy is:

1. Hero
2. The problem
3. How it works
4. Evidence dashboard
5. Three reports / three audiences
6. Who it is for
7. Evidence integrity
8. Pricing
9. Footer CTA
10. Existing footer

The sample report CTA points to `/sample-report`, a public static page built
from fixture data. It must not call production learner APIs or expose real
learner data.

Public copy must avoid unsupported claims such as Ministry approval, KNEC
certification, full KICD compliance, national adoption counts, Cambridge
alignment while pending, or statements implying Scholaroscope is an official
government system.

## Class detail presentation

Class detail uses the existing cohort, enrolled learner, and subject participation reads. Its header and compact summary show returned values. Tabs keep the current URL query and existing return destinations. Subjects use the established subject action builder and mobile action sheet; delivery cards reuse the class routes and cohort detail extension registry. The readiness panel displays cohort setup status and incomplete reason supplied by the backend. No extra requests or client policy calculation were added. A missing or failed response remains visible through the existing loading and error surfaces. Revert the class detail presentation commit to restore the prior arrangement.

## Shared scheme presentation

Scheme cards show subject/level, term/year, lifecycle and planned lesson count.
`SchemeCard` and `SchemeClassList` reuse existing UI primitives. A native
expansion button reveals one link per active authorized class, preserving the
actual application ID and list return URL. Detail opens this list expanded with
the selected class marked. Sharing opens the existing detail picker; downloads
and independent copies use More. Stored titles and class names are unchanged.

The verified gap was presentation: raw concatenated class text, broken
separators and competing actions. This change adds no requests, dependencies,
progress calculations or backend contracts. Class filters retain active
secondary-class matching. Revert the presentation commit to roll back.

Validation: 53 focused tests, TypeScript and scoped lint passed. Expansion state
and native button semantics are tested with react-test-renderer; actual browser
keyboard activation and desktop/mobile visual layouts were not verified because
no browser runner was available. Architecture checks stopped at existing
error-copy violations/expired October 2026 baselines. The production build was
attempted once and blocked by Turbopack rejecting linked node_modules outside
its filesystem root. No performance or production capacity claim is made.

### Compact scheme card actions

The card header previously stretched its action row to the metadata height,
while More retained its smaller default height. The card now aligns both
containers at the start and uses content-sized, wrapping 44px controls:
View plan (BookOpen), Add class (Plus), and More (accessible name
"More scheme actions"). Existing callbacks, destinations, edit restrictions
and supervision labels are preserved. SchemeDetailPage uses a separate,
already start-aligned header and is unchanged. No requests, backend work,
dependencies or shared Button changes were added. Revert this scoped commit
to roll back.

Validation: three focused scheme presentation/page tests, TypeScript and
scoped ESLint passed. A temporary Edge browser fixture rendered the actual
SchemeCard, shared controls and application stylesheet (Next Link replaced
with an anchor), at 1440, 768 and 390px. Long titles and class names were
visually inspected with class lists collapsed and expanded. All action heights
were 44px; widths were approximately 118px, 118px and 92px. No horizontal
overflow occurred. View plan, disclosure, and overflow download callbacks
worked at every width. This is isolated component verification, not an
authenticated application end-to-end check. Architecture validation passed
boundaries, thin pages and loading, then stopped at existing error-copy
violations and expired October 2026 baselines. Browser assets and tooling
remain outside the repository.

## Management teaching dashboard presentation

The instructor dashboard now renders one active section (Today, Learner work,
Attendance or Support) in a single surface. The existing teaching-action queue
continues to own ranking. Session ID owns row identity: Today deduplicates its
input and earlier follow-ups exclude all represented IDs. The recommendation
is emphasized within its row and included in the four-row preview. Earlier
unfinished work starts collapsed; all task stages retain their canonical links.

The page and document title remain Teaching Today through section changes and
refresh. Workspace/actor/generation changes remount section selection. Refresh
keeps usable aggregate content mounted. Unavailable data is identified separately
from an empty workload. Attendance counts distinct learners using the existing
report; support uses the existing score threshold, groups by assessment class,
and counts distinct learners. These populations are never summed.

Contract limits: assessment lists and score data are previews, so task/support
badges explicitly say shown. A complete learner-support projection with reasons
and priority is not supplied by this endpoint; existing score-based support
remains available through its owning learner surface. Teaching week is not
supplied and is explicitly unavailable rather than calculated from term dates.
No backend contracts or Phase 3 behavior changed.

Work measurement: added HTTP requests = 0; per-row/class requests = 0; wire
payload delta = 0 bytes (unchanged endpoints, filters and fields). Manual refresh
retains the existing five owning refresh calls. Aggregate cache keys still carry
organization, actor and workspace generation, with 30-second freshness and the
existing visible-window refresh policy. The section consumes the attendance
items already fetched alongside its counts. Client work is bounded by the
existing returned lists, using ID maps and sets; no population fetch was added.
These are request-graph measurements, not a production network/latency benchmark.

Validation: 40 focused dashboard/queue tests, TypeScript, scoped lint and the production build passed.
Architecture boundaries, thin pages and loading checks passed; the suite stops
on pre-existing error-copy violations and expired baselines. The teaching-memory
guard was updated for single-surface composition and stops on the existing CBC
report-policy navigation capability check. No guard was bypassed. Desktop/mobile
browser screenshots and authenticated interaction verification remain unperformed:
no connected browser automation tool or authenticated fixture was available.
React component interaction tests exercise selection, refresh and workspace reset.
Rollback is the focused presentation commit; no data migration is required.

## Instructor route integration correction

Verified root cause: commit 939fe594 changed InstructorDashboard, which is
consumed by AdminDashboard for self-managed management embedding. The actual
/dashboard/instructor entry renders TeachingTodayPage through DashboardClientShell
and the root PageTitleProvider. It now mounts the same TeachingTodaySections
presentation, adapted from useTeachingToday instead of querying the older dashboard.
The existing hook still owns priorities, calendar contexts and eligibility.
The separate next-action hero, timeline and incomplete panels are removed from
normal teaching composition. Setup-blocked and break/exam compositions remain.
The semantic title hook preserves Teaching Today, Midterm Break and Midterm Exams.

Today deduplicates session IDs, retains the recommendation in a four-row preview,
and excludes all represented sessions from collapsed earlier work. Learner tasks
retain backend assignment actions and assessment review links; counts distinguish
returned task objects from learner submissions. No support population is supplied
by this aggregate: Support explicitly says unavailable and links to the owning
learner surface. It does not infer a risk threshold or claim zero workload.
Attendance reuses the existing authorized report hook and groups returned learners
by class, independently of support. Workspace generation remounts section state
and the existing shell fences manual remote state.

Work: unchanged teaching aggregate payload and ranking; one existing attendance
report read is added on mount and refresh, with no per-class or per-row reads.
No backend, infrastructure, migration, Phase 3 or deployment changes. Both genuine
management and instructor consumers share the presentation rather than maintaining
two copies. Rollback is the focused correction commit.

Validation: 72 focused tests pass, including tests importing the actual route,
section interaction, recommendation visibility, duplicate exclusion, overdue copy,
canonical title provider, workspace generation reset and break/exam/setup states.
Scoped ESLint and production build pass. TypeScript passes after build regenerates
stale Next route declarations (the initial run reported three stale generated
route-param errors). Architecture passes boundaries, thin pages and loading, then
stops at existing error-copy violations and expired baselines; teaching-memory
separately stops at the existing CBC policy navigation capability violation.
Playwright opened the production-built /dashboard/instructor at localhost:3101:
tab title was Teaching Today | Scholaroscope, but the existing workspace network
gate displayed the offline recovery surface, with zero section tabs. Thus desktop,
narrow-screen, quiet and busy authenticated visual verification remains blocked;
component/route tests are not claimed as visual evidence. The pre-existing dev
server at port 3005 instead displayed a client exception. No authenticated session
or reachable workspace fixture was available for the production browser run.
