# Placement teaching

The activated setup view previously stopped at configuration. Instructor schedule cards and
freelance pages navigate to ordinary academic routes, which reject university sessions.
The lobby now mounts the class and term selector inside the existing authenticated TP route.
It uses the placement snapshot, the shared session badge and the existing placement adapter.
The badge accepts a minimal projection because exact TP status is available without ordinary
schedule metadata. Ordinary routes and transports are unchanged.

The selector costs no additional reads until a configured class and term are selected.
Opening the session list costs one capabilities request and one page (up to 100 sessions).
Each subsequent page costs one read. An environment mismatch blocks display.
React Query keys include workspace generation, actor, organization, period, enrollment,
placement, environment, class and term. Changing scope remounts the classroom.
Reopen the placement to refresh setup. Removing the mount rolls back the UI without
touching source records. See PlacementTeaching.test.tsx for the mocked rendering checks.
