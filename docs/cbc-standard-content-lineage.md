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
