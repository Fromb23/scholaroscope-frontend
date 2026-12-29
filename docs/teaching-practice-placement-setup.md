# Teaching Practice placement setup

## Interface checkpoint

The lobby distinguishes institutional waiting, placement setup and active
teaching states from the existing enrollment projection. Placement setup shows
validation blockers next to its live snapshot and requires a confirmation before
activation locks configuration. Activation errors and exact-command retries stay
in that foreground action. The activated classroom shows an empty state when
the saved placement has no class subjects or configured terms. These are
presentation changes over the existing placement and protected-command APIs;
they do not add reads or change the environment boundary. Focused placement and
teaching tests, typecheck and changed-file lint passed. Browser interaction with
an authenticated university placement remains unverified in this checkpoint.

The authenticated TP lobby opens setup when the enrollment projection reports
institutional readiness and placement setup availability. The existing workspace
generation boundary fences responses across workspace changes. The selected
enrollment and active placement key reset the setup view within that workspace.

The placement API owns school creation, snapshots, configuration, activation,
and reassignment. There is no school reference lookup route in this baseline.
The form sends a reference code, name and optional address using the existing
school contract. The server can reuse the matching reference and rejects
conflicting details. Reassignment starts a new environment with its own records.

The setup form uses the shared academic date fields and standard inputs and
selects. Its choices come from the placement snapshot and CBC catalogue. The
pilot offers Grade 10 and Grade 11. Learner registration creates placement
records. After validation, the server checks live period and term eligibility
during activation. The setup view displays returned blockers and marks truncated
snapshot lists. Activation locks configuration.

Commands run online. An uncertain response offers a retry of the original
operation ID, payload and revision in the current open setup view. The backend
checks current authority on retries. Accepted replay refreshes the snapshot.
After reopening the lobby, use the live placement configuration to see what was
saved. There is no offline synchronization for setup.

## Validation

Frontend baseline: `ba1b1910198265d8ebded19414f3e93dc22e31ae`.
Backend baseline: `668f037fe66a0aad73d54530aaa5eb0f54eeb4be`.

The architecture error copy check produced the same 280 diagnostics on a
detached checkout of the frontend baseline and the implementation, including
232 expired baseline entries. The comparison ignored shifted source line
numbers. The existing term selection test's schemes source assertion also
fails against files unchanged from baseline. These checks retain their existing
rules and exceptions.

The focused backend academic configuration invariant suite ran against
disposable local MySQL using `schoolscope.test_settings_tp4`. It covers full
placement configuration in independent environments in one university, Grade 11,
activation, reassignment, and permission boundaries, including authenticated API
checks. Frontend command and UI state tests use mocked responses.

Placement teaching interface integration starts in checkpoint 8D.2.
