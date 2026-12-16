# Frontend cleanup ledger — 2026-12-11

Status: partial cleanup, not completion of the requested inventory or safe deletion.
Base: bc2c9325de66535d9eda777eef67b8a13ccaa85e.

Removed:
- One declaration and its value export: buildLegacyLessonPlanGroups. Repository-wide symbol search found only its definition; runtime calls the shared lessonPlanGrouping implementation. Removed its now-unused type import.
- Seven default React imports: TypeScript unused-local diagnostics identified each; all nine affected test files (including CBC migrations) pass, 41 tests.
- Four direct dependencies: @sentry/nextjs, eslint-plugin-prettier, eslint-config-prettier, eslint-formatter-compact. Repository references outside manifests/lockfile were provenance notices only; Next and ESLint configuration do not load them. Updated lockfile using npm uninstall --package-lock-only --ignore-scripts, preserving shared node_modules. Removed obsolete direct dependency notices.
- Two test transpilation loaders replaced with direct module imports. Retained both .test.mjs files, migrated node:test to Vitest and explicitly included .test.mjs in Vitest discovery. The old Fine Arts loader failed to resolve the active navigation alias; all 10 CBC helper tests now pass.

Counts: zero files removed; one runtime declaration removed; one value export removed; zero type exports removed; eight import declarations removed; four direct dependencies removed. Transitive lockfile pruning is not counted as direct dependency removal.

Retained:
- public/sw.js: URL-loaded service worker.
- prettier: package scripts and lint-staged use it.
- lesson-plan deletion API adapter/hook: required by requested deletion workflow.
- shouldShowInternalRequestActions: alias, not duplicate implementation.
- Backend contract types and enum values: no contract changes made.

Unresolved inventory:
- Original frontend-dead-code-audit.md was not located in this worktree. The 55 unreachable-file, 325 value-export and 396 type-export candidates have not been individually reconstructed/reviewed. No claim is made that all dead code was removed. Dynamic registries, source-text checks and entry-point reachability still require that review.

Validation:
- Focused tests: 9 files, 41 tests passed.
- Full Vitest: 298 files passed, 3 failed; 1514 tests passed, 4 failed. Separate rerun passed both architecture timeout cases (mobile-stats, report-surface); SessionsOverview still fails two tests because next/navigation mock lacks usePathname. Those session files were not changed; baseline causality was not independently established.
- TypeScript with noUnusedLocals/noUnusedParameters: no unused diagnostics remain; fails three pre-existing generated Next route params Promise constraints (CBC outcomes/add, revenue cycles, revenue statements), also observed before edits.
- Full ESLint: passed.
- Architecture: boundary, thin-page and loading checks pass, then expired error-copy baselines fail. No checks weakened.
- Webpack production build: launched; result recorded separately when available.
- No browser/menu/dialog verification: deletion UI has not been implemented.

Safe deletion remains outstanding. Audit confirmed current lifecycle service hard-deletes draft assignments, linked sessions and the plan, and destroy lacks the explicit write-access assertion used by update. No deletion button has been connected to that service. Recoverable audited deletion, server capabilities, receipt replay, locking all dependency writers, scheme-link replacement, and MySQL concurrency tests remain necessary. No backend files or migrations were changed.
