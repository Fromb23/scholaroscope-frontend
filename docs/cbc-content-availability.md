# CBC content availability checkpoint

Lesson preparation now shows a single available source as text, leaving normal
current-grade preparation usable without a redundant source choice. Multiple
sources retain the existing selection/reset contract and original outcome IDs.
API failure exposes Retry; empty results display administrator setup guidance.

This is a partial implementation. The backend still returns outcomes without
an authoritative availability classification; the empty message therefore does
not claim to distinguish catalogue absence, initialization and exclusions.
The earlier-source management workflow and full cross-consumer regression matrix
remain outstanding. See backend `server/docs/testing/cbc-content-availability.md`.

Validation: TypeScript, scoped selector ESLint and existing assessment-selector
test passed. No production changes or deployment were performed.
Architecture checks pass boundaries, thin pages and loading copy, then fail
existing error-copy violations and expired 2026-10-31 baselines. Guards were not
changed or suppressed.
