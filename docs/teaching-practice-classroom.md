# Placement teaching

## Presentation checkpoint

The existing placement classroom keeps its class/term selector, protected
commands and shared teaching components. It now explains empty class and term
states. Professional records keep the exact lecturer and student authority
checks, with clearer tabs and grouped evaluation feedback, observations and
rubric responses. No teaching or supervision request contract changed.

## Operational classroom (8D.3)

Requires backend discovery commit b3935bf1 on feat/tp-ui-discovery.
Manual scheme pacing uses the signed preview for the selected canonical range.
Applications use the destination class. Entry edits and retained transitions use
scheme revisions. Prepare from an active application, save the lesson, review
the teaching sections and schedule a lesson or a Music practical. Delivery
includes manual outcomes, attendance, reflection and numeric evidence. Rubric
options require an active placement scale. Music uses teacher observation notes.
The progress view shows the backend class coverage and learner outcome projections.
These are not formal term reports.

The individual classwork forms support formative tests, scoring, corrections,
finalization and results, plus assignment drafts, publication to all active or
selected learners, text responses, marking and closure. Ordinary score tables
require reporting and approval routes. TP uses only the placement register.
The shared attendance table suppresses ordinary profile links in this context.
The UI waits for the complete paginated register before editing. Load more
follows next_after on demand. Larger sets require additional pages. Save in
batches of up to 500 changed learners. No background polling or sync.

Each selected classroom uses one existing protected command slot scoped by
organization, actor, period, enrollment, placement, environment, class and term.
Submit persists the original command. Reopen the same classroom to retry an
uncertain submission. A replay refreshes affected resources and does not replace
live data with a receipt. Conflicts require checking the refreshed register.
Unsubmitted form edits are local to the open task. There is no offline teaching,
file upload, AI, project, independent approval, group, combined class, reporting,
follow-up or learner administration workflow here.

## Entry and work budget

The activated setup view previously stopped at configuration. Instructor schedule cards and
freelance pages navigate to ordinary academic routes, which reject university sessions.
The lobby now mounts the class and term selector inside the existing authenticated TP route.
It uses the placement snapshot, the shared session badge and the existing placement adapter.
The badge accepts a minimal projection because exact TP status is available without ordinary
schedule metadata. Ordinary routes and transports are unchanged.

The selector costs no additional reads until a configured class and term are selected.
Opening the session list costs one capabilities request and one page (up to 100 sessions).
Each subsequent page costs one read. An environment mismatch blocks display.
React Query keys include workspace generation, actor, organization, period, enrollment,
placement, environment, class and term. Changing scope remounts the classroom.
Reopen the placement to refresh setup. Removing the mount rolls back the UI without
touching source records. See PlacementTeaching.test.tsx for the mocked rendering checks.

## University supervision

The existing Teaching Practice lobby opens the period roster for coordinators and assigned lecturers.
Coordinator allocation uses exact geographic rules and accepts manual corrections for selected enrollments.
The allocation panel also manages supervision responsibilities and the institution's versioned evaluation rubric.
Lecturers select a placement and classroom references through scoped discovery. Evidence reads use the period
supervision endpoint. Attendance is aggregated. Visits carry planned and actual times separately.
Evaluators finalize saved feedback and release it in a separate action. Students open their own professional
records in the lobby and select existing placement artifacts when submitting a portfolio version.

The focused UI scenarios are in supervision.test.tsx. The backend discovery and two-placement integration
scenarios are in test_supervision_discovery.py on feat/tp-ui-discovery.
