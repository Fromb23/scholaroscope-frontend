# Earlier-grade teaching content

The CBC backend offers verified standard earlier-grade sources without
per-workspace approval. Current-grade content is the default; choosing an earlier
source clears strand/sub-strand selection and planned outcomes while preserving
the destination class and current term. A single available source is displayed
without a redundant required selector.

Source availability and explanatory notices come from the backend curriculum
context. Missing lineage, ambiguous lineage, unavailable catalogue and explicit
institutional restrictions are separate explanations. Only ambiguous/custom
mappings require curriculum review. Custom approved mappings remain supported;
original earlier outcome IDs are submitted intact. The client never matches
subject titles or opens historical classes to obtain catalogue content.

Deploy the backend migration and reviewed `seed_cbc_content_lineage` mapping
before this frontend. Exact commands, provenance checks, rollback and restriction
semantics are owned by backend `server/docs/cbc-standard-content-lineage.md`.
Workspace/actor/generation query dimensions remain unchanged.

Validation: both lesson and assessment selector tests pass; TypeScript and
scoped ESLint pass. The architecture aggregate passes boundaries, thin pages
and loading copy, then fails on existing expired error-copy baselines. No
baseline was extended or suppressed. Backend verification includes 56 focused
MySQL policy/workflow/project/scheme tests plus four historical reporting tests.

## Scheme creation and participation (December 2026)

The selected current teaching context and participating streams are separate.
A resolved class never receives the missing-class error because streams are
empty. Eligibility pending, request failure/retry, no eligible destinations and
missing selection have separate messages. Requests depend on context/term IDs
rather than term or URL object identities; cleanup ignores older responses.
Workspace generation remounts the workflow. A changed context/term clears
participation; a refresh of the same context retains still-eligible choices.

?Choose curriculum content? uses the existing scheme catalogue backed by the
lesson-preparation source resolver. Grade and subject labels identify earlier
content, without opening a historical class or requiring an old scheme. Unknown
coverage, ordering, allocation, explicit deferral and capacity rules remain.
Repeated catalogue content requires the deliberate-practice option.

?Bring forward previous work? remains optional. Suggestions use explicit learner
transition lineage plus the same historical-read scope as the scheme list.
The UI shows source context and scheme title, and submits source scheme,
revision and entry identifiers. Generation rechecks those identifiers and each
destination stream, retains the original outcome subset, and persists historical
versus teacher-selected catalogue provenance through lesson handoff.
No authorized previous work produces the catalogue fallback action.

Validation: 41 focused frontend tests (wizard validation, sequence interactions,
historical selection/fallback, adaptive helpers), TypeScript and scoped ESLint
passed. Backend MySQL evidence and limitations are recorded in the backend
testing coverage document. Frontend architecture passes boundary/thin-page/loading
guards then stops on existing expired error-copy baselines; no guard was changed.
No browser-driven live API test was executed. No schema migration is introduced.
