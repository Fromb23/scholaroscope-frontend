# Teaching Practice admission UI

## Student teachers and regions interface checkpoint

The student teachers and regions routes share the existing period selection,
institutional history semantics and supervision workspace. Roster and areas
tabs navigate between their registered routes with the selected period in the
URL. Coordinator configuration tabs remain behind allocation authority;
historical records are labelled read only. The roster keeps server search,
region/zone filters, cursor paging and assigned lecturer scope. Its counts
describe only the displayed page. Empty states distinguish filters, no current
enrollment and an empty lecturer scope. The enrollment-link action navigates
to Settings for an authorized coordinator; it does not issue a link.

Regions show zones only for the selected parent. Create dialogs reuse the
protected allocation command and its retry, pending, success and error state.
Exact county/constituency rule submissions retain the existing service
contract. No backfill runs automatically. There is no full-roster export
endpoint; the reference CSV action is deferred to a backend export contract.
The interface adds no requests, dependencies or backend changes. Reverting
the presentation commit restores the previous layout without data migration.

Validation: focused supervision, section and route tests, TypeScript, scoped
ESLint and production build passed. The aggregate architecture check stopped
at the existing expired error-copy baseline after boundary, thin-page and
loading checks passed. Authenticated desktop/mobile and theme screenshots
require a connected university fixture and browser runner, which were not
available in this checkpoint.

## Interface refinement checkpoint

The coordinator overview uses only period, invitation, region, zone and current
enrollment-link reads for its setup steps. Unknown reads remain unavailable;
university-wide enrollment totals and activity are not inferred from the paged
roster. Practice periods now use a create action sheet and a lifecycle table.
Closing a period, revoking an invitation and revoking an enrollment link require
an explicit confirmation. Link issuance keeps the raw URL in component memory
for one-time copying, with clipboard success and failure feedback. List rows
show metadata only.

Lecturer invitations remain separate from the period-scoped admitted lecturer
and supervision-assignment discovery. The invitation API does not provide names
or membership dates. The roster retains server-side search, filters and keyset
pagination. Region and zone selection uses the returned parent ID. Public staff
and student admission now show explicit account paths and the existing account,
institutional proof and completion stages. The new-account login activation still
uses the existing public email verification route. Student subject chips let an
applicant review or remove comma-separated subjects without changing the API
array payload.

The TP parent navigation highlight is exact so coordinator child destinations
highlight singly. The placement lobby now presents enrollment and setup state in
cards with a clear next action. Existing plugin registration, workspace scope,
protected commands, academic teaching components and backend contracts are
unchanged. These changes add no new endpoints or dependencies. Reverting the
presentation commits restores the prior UI without data migration.

Focused TP and navigation tests, typecheck, changed-file lint and production
build passed. Aggregate architecture validation stops at the existing expired
error-copy baseline. Live admission, university actions, desktop/mobile browser
screenshots and theme inspection require a running authenticated university
fixture and were not performed by the component tests.

## Coordinator overview checkpoint

The admission-only TP plugin registers coordinator navigation and exact-permission
routes for Overview (`lobby.view`), Practice periods (`programme.manage`),
Student teachers and Supervision (`roster.view`), Lecturers (`staff.invite`),
Regions & zones (`allocation.manage`), and Settings (`links.manage`). Every
route also requires the enabled TP capability and `lobby.view`. The existing
school shell, mobile navigation, workspace switcher, cards and buttons remain
shared. Lecturer and student teacher entry stays on the original lobby.

The overview reads existing period, invitation, enrollment-link, region and
zone APIs. A created period, pending or accepted invitation, configured region
and zone, and current non-revoked enrollment link describe procedural progress;
they are not new backend admission prerequisites. The period status and dates
come from the period response. The roster is paginated and supplies no
university-wide enrollment or supervisor totals; the overview therefore omits
numeric totals. There is no authorized TP activity feed, so it shows an
unavailable state instead of invented events. Failed reads do not become zero.

Operational pages reuse the existing configuration and supervision surfaces.
The overview passes a selected period and a validated bounded `returnTo` to
them. The back destination is restricted to the TP overview and its positive
period ID. Workspace-generation remounting clears local selection on switch or
revocation. No backend request contract or migration changed.

The customer application uses the existing global account, workspace session and dashboard shell. An `ADMISSION_ONLY` workspace loads the Teaching Practice plugin only when the backend reports its product capability enabled. Exact `teaching_practice.*` permission keys gate lobby and coordinator actions. Ordinary academic routes and academic shell queries are unavailable in this workspace mode.

The authenticated `/teaching-practice` page reads `GET /api/teaching-practice/lobby/`. Its enrollment `state` comes from the backend. Staff may have an empty enrollment list; this is a valid lobby result. The coordinator surface uses the period, lecturer invitation and reusable link endpoints. A generated URL is presented only from the issuance response because list results contain metadata without the raw token.

Public `/teaching-practice/staff` and `/teaching-practice/student` pages resolve the admission token through the preview API. Registration uses the TP account operation, which creates no freelance workspace. Existing accounts use their global login credentials and a separate institutional email. The institutional challenge is requested and verified through the TP admission operations. Email links reach `/verify-email-address`; the applicant copies the proof token back into the open admission tab. Passwords and proof tokens remain in component memory only. Admission completion uses an ordinary login and workspace switch before entering the lobby.

The backend integration branch based on `94c34fe8` points staff invitation and student enrollment URLs at the trusted `FRONTEND_URL`. The API preview endpoint remains available for backend clients. Local live admission requires a running backend, database, email delivery and disposable university identities.

## Workspace entry and page identity

The shared workspace home resolver uses the active server-projected workspace mode,
effective Teaching Practice capability, exact lobby permission and operating
context. Admission-only members with both TP grants enter `/teaching-practice`
after login, session restoration through `/dashboard`, or workspace switching.
The same rule applies to coordinators, lecturers and student teachers. Normal
school, freelance and Principal context homes retain their existing routes.
`/dashboard` is an entry dispatcher, not an academic page grant. A revoked TP
capability or lobby permission leaves the member at a stable access state rather
than redirecting to a denied TP route. Authorized deep links continue through
the existing route guard.

The TP manifest declares the workspace entry. TP navigation uses the shared
`workspace.primary` slot, and registered route rules own every protected TP
destination. The lobby and coordinator sections register page components with
the existing plugin page route registry. The dashboard shell and route renderer
contain no TP component or route prefix branch. Unknown TP paths deny access;
the backend retains placement and actor authorization.

The prior fallback ran only after the dashboard shell denied `/dashboard` and
could redirect to TP even when TP access had been revoked. The resolver and guard
now share the same capability-based destination decision. No new API read is
introduced: fresh login and workspace switching use their existing response,
and session restoration uses the existing auth context. The route decision adds
no HTTP requests; it can be reversed by restoring the previous client routing
without data migration. TP page titles register in the plugin page identity
extension, including the public staff and student admission routes. The title
provider observes late plugin registration on the same path.

Focused entry, switch, access and title tests, typecheck and production build
passed on this branch. Repository-wide lint reports 179 existing unrelated
errors; lint on the changed files passed. The aggregate architecture check stops at existing
expired error-copy baselines on `origin/main`; the workspace and plugin boundary
checks also report existing unrelated route and copy findings. Plugin loading
and security-presentation checks passed. No backend or live admission fixture
was changed for this routing correction.

The public admission client sends no credentials or Cache-Control request header. The backend supplies `Cache-Control: no-store` on responses. A 404 or 410 preview identifies an invalid or expired link; a connection failure shows a connection message, and other HTTP failures show a temporary service message.
