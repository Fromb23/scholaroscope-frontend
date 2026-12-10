# CBC rollover review validation — 2026-12-10

The isolated worktree continues `fix/cbc-rollover-policy-and-review`; the original
Phase 3 workspace was never staged, stashed or edited.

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
