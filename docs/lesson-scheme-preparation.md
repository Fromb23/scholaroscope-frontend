# Mandatory scheme application for new preparation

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
