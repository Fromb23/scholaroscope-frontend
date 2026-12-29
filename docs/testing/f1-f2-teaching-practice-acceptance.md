# F1/F2 Teaching Practice frontend acceptance, 2026-12-29

Branch: `feat/tp-interface-restructuring`. Baseline HEAD: `dfe50ed8843854881a523c2148ce82a21e4bf17b` (same as origin). F1/F2 history reviewed: `e6e7ade6`, `e7a50725`, `f02d2462`, `8fc034fb`, `d42a69f1`, `dfe50ed8`. Untracked `.ai/` and `.idea/` files were preserved. No backend or production data was changed.

Evidence classes: **mocked** means Vitest component, adapter or route tests with synthetic API responses. **static** means source, route, or architecture inspection. **browser** means a real browser with a running API and disposable identities. No browser fixture, browser runner, or local API was available during this validation; no row claims live end-to-end success.

| Workflow tested | Expected behaviour | Observed behaviour and supporting evidence | Result |
| --- | --- | --- | --- |
| Coordinator login and workspace entry | Normal login enters TP overview with capability and exact lobby grant | Mocked entry and route tests passed (`workspaceEntry.test.tsx`, `routeAccess.test.ts`); no live login | BLOCKED |
| Coordinator sidebar and registered actions | All visible entries resolve to guarded pages | Static `navigation.ts`, `routeAccess.ts`, `pageRoutes.tsx`; mocked plugin extension and route tests passed; no browser clicks | BLOCKED |
| Practice periods, lecturer invites, regions and zones, enrollment links | Authorized configuration persists and updates | Mocked TP contracts and supervision tests passed; no isolated API or email delivery for live mutations | BLOCKED |
| Student roster and coordinator supervision | Scoped roster, allocation, evaluation surfaces work | Mocked `supervision.test.tsx` passed; no real allocation or evaluator journey | BLOCKED |
| Page titles, return, refresh, history | Correct identities and bounded return paths survive navigation | Mocked page identity and route tests passed; browser refresh/history untested | BLOCKED |
| Lecturer invitation, login, assigned roster and feedback | Invited lecturer sees assigned periods and can evaluate within scope | Mocked admission and supervision tests passed. Direct Supervision route had a loading defect for lecturer authority; fixed and covered by `CoordinatorSection.test.tsx`. No live lecturer session | BLOCKED |
| Lecturer coordinator denial | No coordinator actions without exact grants | Static route and navigation guards plus mocked route tests passed; no live 403 check | BLOCKED |
| Student enrollment, institutional verification and lobby | Public admission progresses to institutional proof and lobby | Mocked admission API/page and lobby tests passed; no live email, account or browser | BLOCKED |
| Student placement, teaching and feedback | Placement setup and teaching stay in their environment; records and portfolio follow exact grants | Mocked placement, classroom and supervision tests passed; no live mutation or cross-placement probe | BLOCKED |
| Existing school admin, instructor, Principal and freelance interfaces | Established entry and navigation remain available | Mocked workspace entry, dashboard shell, route and auth tests passed; no live sessions for these actors | BLOCKED |
| Workspace switch, auth/logout, route protection | Context changes fence stale state; logout and unknown routes deny correctly | Mocked runtime, workspace isolation and auth tests passed; no browser history or logout replay | BLOCKED |
| Themes, notifications, plugin disablement | Optional UI remains scoped and disabled capability stays denied | Mocked notification isolation, plugin extension and shell tests passed; plugin loading architecture check passed; no live theme or disablement exercise | BLOCKED |
| Optional failures, 401, 403, 409 and plugin recovery | Navigation remains available; auth, denial and conflict states follow current policies | Mocked API/auth/TP tests and static loading/error paths; no live response injection for all status cases | BLOCKED |
| Unknown and unauthorized TP routes | Protected without inferred authority | Mocked route access tests passed; no real browser deep link | BLOCKED |

## Gates

- Focused TP and shell suite: 14 files, 87 tests passed. Auth/runtime/isolation suite: 14 files, 72 tests passed. Lecturer regression: 1 test passed.
- `npm run typecheck`: passed. `npm run build`: passed. `npm run check:plugin-loading`: passed. Changed-file ESLint and `git diff --check`: passed.
- `npm run check:architecture`: failed at existing expired error-copy baseline. `npm run check:plugin-boundaries`: failed at two existing public TP admission route imports. Repository-wide `npm run lint` failed with 179 errors (0 warnings), matching the 179-error baseline recorded in `docs/teaching-practice-admission-ui.md`; changed-file ESLint passed.

## Decision and blockers

Acceptance is **blocked**. Mandatory repository gates do not pass, and actual browser integration of coordinator, lecturer, student and established workspaces remains unvalidated. A disposable university, school, Principal and freelance fixture with email delivery and an accessible API is needed for live checks. No backend contract blocker was demonstrated by this frontend validation. The failing architecture baselines are existing frontend gate debt and were not bypassed.
