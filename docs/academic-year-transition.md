# Academic-year transition client contract

The Years page renders the backend-projected `transition_eligibility`; it does
not infer eligibility from a display name or from future dates. Actors must hold
all three exact capabilities used by the backend: `academic.years.manage`,
`academic.cohorts.manage_setup`, and `learners.manage_placement`.

An eligible future year opens preparation mode. An effectively current year
opens current-transition mode and shows the backend-selected effective date.
Ended years cannot execute new work, but their saved results remain openable.
When execution is unavailable, the backend reason is shown next to the action.

Opening the modal always retrieves destination-scoped persisted transitions.
Completed items remain results, retryable items may resume, and stale or other
non-retryable items require a new preview and confirmation. After an uncertain
execution response, the client retrieves persisted results for the reviewed
digest before offering another execution.

Existing proven rollovers, other compatible destination cohorts, repeat
destinations, and existing intake cohorts require explicit selection or
confirmation. The UI reports existing intake learner counts and never treats an
occupied cohort as empty. Terms and calendar configuration are read-only
context in this workflow.

Each non-terminal source cohort has an explicit structural carry decision.
Carrying structure is independent of learner decisions and applies to empty
cohorts; it continues the reviewed cohort, compatible subjects, and eligible
teaching assignments. Choosing not to carry creates none of that progressing
structure and does not turn the source into a new-intake request. Terminal
levels cannot be given an invented higher destination.

For an existing destination, the backend projects current staffing, proposed
inheritance, skipped targets, and history confidence. The administrator must
explicitly confirm inheritance into reviewed vacant targets. Existing or
replacement teachers and assignments removed after earlier inheritance are
preserved. Where legacy plugin history cannot distinguish a never-staffed target
from an intentionally vacant target, the UI labels the ambiguity and requires
the same explicit review; it never silently restores access.
