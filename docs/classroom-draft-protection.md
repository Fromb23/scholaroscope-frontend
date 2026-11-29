# Classroom draft protection

Phase 1 protects attendance and assessment-score input on the current device.
MySQL and the existing authorized bulk mutation endpoints remain authoritative.
The browser does not auto-submit, replay, or background-synchronize academic
writes.

## Decision record

The verified gap was volatile component state: attendance replaced its state on
ordinary record refresh, score entry cleared every edit after a bulk response,
and neither workflow survived reload. The server already has transactional,
authorized bulk writes and relationship-complete mutation responses. Adding a
backend draft service, another database, polling, or a conditional-write claim
would increase total work without closing the local-loss gap.

The solution is one native IndexedDB foundation shared by both workflows. It
adds no runtime dependency, no network request, no polling loop, and no service
worker write behavior. Removing the hook and database is a bounded reversal;
server records and contracts are unchanged.

## Shared contract

Draft identity is the tuple `user ID + organization ID + domain + record ID`.
Workspace generation fences mounted work but is deliberately absent from the
durable key so the same authorized user can restore after reload. A key is not a
security boundary. Hydration occurs only after authenticated record access has
mounted the workflow, and the server reauthorizes every eventual save.

The version-1 envelope stores only dirty editable fields. Each field stores its
base server value and local value, preserving property absence, explicit null,
and empty string. It does not store names, rosters, tokens, credentials,
permissions, capability snapshots, or complete API responses.

The shared layer owns:

- the IndexedDB schema and version check;
- scoped keys, serialized/coalesced writes, local and storage revisions;
- compare-and-swap transactions and account-generation fences;
- hydration fencing, storage status, explicit discard, and unload/link warnings;
- the 50-unresolved-draft per-account device limit; and
- atomic account purge on explicit logout.

Edits update React state immediately. A 200 ms coalescing window reduces
keystroke transactions. The UI says that a draft is saved on the device only
after its IndexedDB transaction completes; unmount and `beforeunload` are never
the only persistence path. At the limit the next draft is refused and existing
work is retained—there is no oldest-draft eviction. Phase 1 does not silently
expire unresolved drafts.

IndexedDB unavailability, quota failure, malformed data, or an unsupported
domain payload leaves online saving and in-memory editing available. The UI
reports that device protection is unavailable. Incompatible stored work is not
deleted automatically.

## Domain ownership and reconciliation

Attendance owns status/notes, roster membership, completeness, mark-all, and
payload construction. It never changes unmarked input to present and constructs
the one bulk payload only from the current authorized roster.

Assessment score entry owns score/rubric/status/comment semantics, participation
eligibility, configuration validity, null-versus-omitted fields, and the existing
status/grade coupling. It remains sparse and uses the existing one-request bulk
entry path.

Both adapters perform field-level three-way reconciliation:

- a clean field follows the server because no local value is stored;
- server equal to base keeps the local edit;
- server equal to local removes the accepted edit;
- server different from base and local retains both and requires the user to
  choose `Use my draft` or discard;
- removed learners and invalid score/rubric configuration remain blocked and
  cannot be forced into an obsolete payload.

Read-only lifecycle changes never trigger submission. The local values remain
visible with a warning until the actor discards them or regains legitimate write
access.

Save captures a revisioned snapshot. A successful authoritative mutation
acknowledges only fields whose base/local pair still equals that snapshot, so a
newer edit remains dirty. Dashboard invalidation is detached from the academic
commit result: its failure is a refresh warning, not a failed attendance/score
write. A rejected or lost response retains the draft because the client cannot
know whether the server committed; the next authorized read reconciles before
another save.

## Multiple tabs and lifecycle

The minimal multi-tab policy is transactional conflict reporting. Every write
and delete checks the last observed storage revision in the same IndexedDB
transaction. A stale editor cannot replace or delete the newer device draft.
The conflicted tab keeps its in-memory input and asks the user to reload/review
rather than using silent last-writer-wins behavior.

Workspace switching remounts the workflow and detaches the old scope. Scope and
generation checks reject late hydration. Explicit logout clears authority and
navigates immediately, while draft purge runs without delaying that path. Purge
increments an account fence and deletes that account's drafts in one
transaction, so an outstanding old write cannot recreate them. Failure is
reported as unconfirmed erasure; the client does not claim secure deletion.
Connection loss and transient authentication/network failure do not purge.

Drafts are ordinary same-origin IndexedDB data. They are not encrypted and do
not protect against same-origin script execution or a person with access to the
same browser profile.

## Evidence and limits

The request graph is unchanged:

| Operation | Added HTTP requests | Academic save requests |
| --- | ---: | ---: |
| Edit, persist, hydrate, reconcile | 0 | 0 |
| Save attendance | 0 | 1 existing bulk request |
| Save assessment scores | 0 | 1 existing bulk request |

UTF-8 JSON measurements use synthetic version-1 envelopes with two dirty fields
per row. They measure serialized input size, not IndexedDB allocation, browser
quota, encryption, compression, or production rosters.

| Dirty rows | Attendance envelope | Score envelope |
| ---: | ---: | ---: |
| 30 | 2,761 bytes | 2,835 bytes |
| 60 | 5,312 bytes | 5,446 bytes |
| 100 | 8,713 bytes | 8,927 bytes |

Interaction state changes are synchronous React updates. Device writes begin
after the documented 200 ms coalescing window and are acknowledged only after
transaction completion. No authenticated browser fixture or low-end device was
available in this checkout, so no IndexedDB latency, reload UX, offline cold
start, or low-end performance claim is made. The production build and
deterministic memory-driver tests validate code paths, not browser storage speed.

## Explicit limitations

Phase 1 does not provide offline login, guaranteed cold-start workspace access,
background replay, permanent storage, or atomic cross-device conflict
prevention. The service worker continues to bypass API writes. The backend has
no general conditional-write/version contract, so a server change can occur
between the last observed read and the authorized bulk write. Local
reconciliation reduces accidental overwrite against observed state; it does not
close that remaining read/write race.
