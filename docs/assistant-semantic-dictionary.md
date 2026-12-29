# Assistant semantic dictionary integration

Scholaroscope's backend is the sole owner of product interpretation and execution
semantics. The frontend does not maintain a glossary, semantic selector, entity
resolver, or capability gate.

The backend supplies a versioned, bounded semantic selection to each assistant
interpretation, validates provider proposals, resolves records through governed
services, and checks capability semantic dependencies before execution. Safe
diagnostics may include the server-supplied dictionary version, concept keys,
entry count, payload bytes, provider-call count, and existing stage timings; they
remain protected by the backend environment flag and exact diagnostics
permission.

The conversation UI should continue rendering the backend's existing structured
clarification, limitation, error, and result blocks. It must not infer that a
visible level such as Grade 10 is a class, reinterpret a short stream answer,
turn a definition into an available operation, or treat an unsupported operation
as retryable. General educational explanations require no frontend business-tool
state.

The preserved audit snapshot and operational dictionary live in the backend; see
`server/docs/ASSISTANT_SEMANTIC_DICTIONARY.md` there for ownership, reconciliation,
selection, execution gating, limitations, and update workflow. Future public API
changes should update backend contracts and tests first, followed by generated or
read-only frontend types if needed. Do not create a second independent dictionary.

## Principal conversation presentation

The blank Principal canvas offers editable question starters. Choosing one fills and focuses the existing composer; the first authorized message submission still creates the conversation. The CBC starter appears only when the current academic year identifies CBC/CBE. These starters do not interpret a query or claim an operation is available; backend clarification and capability checks remain authoritative. Existing history pagination, conversation management, retry, source blocks, and run polling are unchanged. No additional request is made for the starters. Revert the Principal presentation commit to restore the earlier canvas.

Conversation route IDs select UI state but never authorize records. The history
surface initially renders at most ten recent conversations and pages older or
searched results. A blank conversation is not persisted until the backend
accepts its first authorized message; titles remain trimmed plain text and
renameable. Academic-context failure does not remove conversation navigation,
and disconnected intelligence must remain explicit without fabricated replies.

Message acceptance follows the backend asynchronous run contract. Render only
server-reported stages, poll inside the active organization/conversation
lifecycle, and retry the linked failed run without creating a second user
message. Follow-mode pauses when the reader scrolls away from the latest result.
