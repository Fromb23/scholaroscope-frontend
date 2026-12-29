# Teaching Practice admission UI

The customer application uses the existing global account, workspace session and dashboard shell. An `ADMISSION_ONLY` workspace loads the Teaching Practice plugin only when the backend reports its product capability enabled. Exact `teaching_practice.*` permission keys gate lobby and coordinator actions. Ordinary academic routes and academic shell queries are unavailable in this workspace mode.

The authenticated `/teaching-practice` page reads `GET /api/teaching-practice/lobby/`. Its enrollment `state` comes from the backend. Staff may have an empty enrollment list; this is a valid lobby result. The coordinator surface uses the period, lecturer invitation and reusable link endpoints. A generated URL is presented only from the issuance response because list results contain metadata without the raw token.

Public `/teaching-practice/staff` and `/teaching-practice/student` pages resolve the admission token through the preview API. Registration uses the TP account operation, which creates no freelance workspace. Existing accounts use their global login credentials and a separate institutional email. The institutional challenge is requested and verified through the TP admission operations. Email links reach `/verify-email-address`; the applicant copies the proof token back into the open admission tab. Passwords and proof tokens remain in component memory only. Admission completion uses an ordinary login and workspace switch before entering the lobby.

The backend integration branch based on `94c34fe8` points staff invitation and student enrollment URLs at the trusted `FRONTEND_URL`. The API preview endpoint remains available for backend clients. Local live admission requires a running backend, database, email delivery and disposable university identities.

The public admission client sends no credentials or Cache-Control request header. The backend supplies `Cache-Control: no-store` on responses. A 404 or 410 preview identifies an invalid or expired link; a connection failure shows a connection message, and other HTTP failures show a temporary service message.
