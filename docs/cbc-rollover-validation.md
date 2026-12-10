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
