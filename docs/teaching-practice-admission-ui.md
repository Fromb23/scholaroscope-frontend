# Teaching Practice admission UI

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
