import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CLASSROOM_DRAFT_LIMIT_PER_USER,
  acknowledgeDraft,
  classroomDraftKey,
  createMemoryClassroomDraftStorage,
  draftHasChanges,
  reconcileDraft,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
  setDraftField,
  useClassroomDraft,
  type ClassroomDraftEnvelope,
  type ClassroomDraftPayload,
  type ClassroomDraftScope,
  type DraftStorageDriver,
} from './classroomDraft';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const scope: ClassroomDraftScope = {
  userId: 3,
  organizationId: 9,
  domain: 'attendance',
  recordId: 21,
};

function envelope(
  targetScope: ClassroomDraftScope,
  payload: ClassroomDraftPayload,
  localRevision = 1,
): ClassroomDraftEnvelope {
  return {
    schemaVersion: 1,
    key: classroomDraftKey(targetScope),
    scope: targetScope,
    storageRevision: 0,
    localRevision,
    updatedAt: '2026-11-29T10:00:00.000Z',
    payload,
  };
}

describe('classroom draft reconciliation and storage', () => {
  afterEach(() => resetClassroomDraftStorageForTests());

  it('preserves local values, accepts matching server values, and reports divergence', () => {
    let payload: ClassroomDraftPayload = { rows: {} };
    payload = setDraftField(payload, 1, 'status', '', 'PRESENT');
    payload = setDraftField(payload, 2, 'status', '', 'ABSENT');
    payload = setDraftField(payload, 3, 'notes', '', 'Called home');

    const result = reconcileDraft(payload, {
      rowExists: (rowId) => rowId !== 3,
      fieldIsValid: () => true,
      serverValue: (rowId) => rowId === 1 ? '' : 'ABSENT',
    });

    expect(result.rows['1'].status).toEqual({ base: '', local: 'PRESENT' });
    expect(result.rows['2']).toBeUndefined();
    expect(result.rows['3'].notes).toMatchObject({ invalid: true, conflict: true });

    const conflict = reconcileDraft(payload, {
      rowExists: () => true,
      fieldIsValid: () => true,
      serverValue: () => 'LATE',
    });
    expect(conflict.rows['1'].status).toMatchObject({ server: 'LATE', conflict: true });
  });

  it('acknowledges only the submitted snapshot and preserves later edits', () => {
    const submitted = setDraftField({ rows: {} }, 1, 'notes', '', 'First');
    const current = setDraftField(submitted, 1, 'notes', '', 'Newer');
    const remaining = acknowledgeDraft(current, submitted);
    expect(remaining.rows['1'].notes.local).toBe('Newer');
    expect(draftHasChanges(remaining)).toBe(true);
    expect(draftHasChanges(acknowledgeDraft(submitted, submitted))).toBe(false);
  });

  it('rejects stale independent-tab writes instead of silently replacing them', async () => {
    const storage = createMemoryClassroomDraftStorage();
    const first = await storage.load(scope);
    const second = await storage.load(scope);
    const payload = setDraftField({ rows: {} }, 1, 'status', '', 'PRESENT');

    await expect(storage.save(envelope(scope, payload), 0, first.fence)).resolves.toBe(1);
    await expect(storage.save(envelope(scope, payload), 0, second.fence)).rejects.toThrow(/another tab/i);
  });

  it('fences pending writes when explicit logout purges the account', async () => {
    const storage = createMemoryClassroomDraftStorage();
    const loaded = await storage.load(scope);
    await storage.purgeUser(scope.userId);
    const payload = setDraftField({ rows: {} }, 1, 'status', '', 'PRESENT');
    await expect(storage.save(envelope(scope, payload), 0, loaded.fence)).rejects.toThrow();
    await expect(storage.load(scope)).resolves.toMatchObject({ envelope: null, fence: 1 });
  });

  it('refuses the bounded account limit without evicting unresolved drafts', async () => {
    const storage = createMemoryClassroomDraftStorage();
    const payload = setDraftField({ rows: {} }, 1, 'status', '', 'PRESENT');
    for (let recordId = 1; recordId <= CLASSROOM_DRAFT_LIMIT_PER_USER; recordId += 1) {
      const itemScope = { ...scope, recordId };
      await storage.save(envelope(itemScope, payload), 0, 0);
    }
    const overflowScope = { ...scope, recordId: CLASSROOM_DRAFT_LIMIT_PER_USER + 1 };
    await expect(storage.save(envelope(overflowScope, payload), 0, 0)).rejects.toThrow(/already has/i);
    await expect(storage.load({ ...scope, recordId: 1 })).resolves.toMatchObject({ envelope: { scope: { recordId: 1 } } });
  });
});

type HookState = ReturnType<typeof useClassroomDraft>;
let latest: HookState | null = null;
const namedStates = new Map<string, HookState>();

function Consumer({
  targetScope = scope,
  validate = () => true,
}: {
  targetScope?: ClassroomDraftScope;
  validate?: (payload: ClassroomDraftPayload) => boolean;
}) {
  const state = useClassroomDraft({
    scope: targetScope,
    enabled: true,
    workspaceGeneration: 1,
    validate,
  });
  useEffect(() => { latest = state; }, [state]);
  return createElement('draft-consumer');
}

function NamedConsumer({ name }: { name: string }) {
  const state = useClassroomDraft({
    scope,
    enabled: true,
    workspaceGeneration: 1,
    validate: () => true,
  });
  useEffect(() => { namedStates.set(name, state); }, [name, state]);
  return createElement('named-draft-consumer');
}

describe('classroom draft hook lifecycle', () => {
  beforeEach(() => {
    latest = null;
    namedStates.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetClassroomDraftStorageForTests();
  });

  it('persists, unmounts, and restores without network work', async () => {
    const storage = createMemoryClassroomDraftStorage();
    setClassroomDraftStorageForTests(storage);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.updatePayload((current) => setDraftField(current, 1, 'status', '', 'PRESENT'));
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(latest!.storageState).toBe('saved'));
    await act(async () => renderer.unmount());

    latest = null;
    await act(async () => {
      renderer = create(createElement(Consumer));
      await Promise.resolve();
    });
    expect(latest!.payload.rows['1'].status.local).toBe('PRESENT');
    await act(async () => renderer.unmount());
  });

  it('does no storage work merely because a component renders again', async () => {
    const base = createMemoryClassroomDraftStorage();
    const load = vi.fn(base.load);
    const save = vi.fn(base.save);
    setClassroomDraftStorageForTests({ ...base, load, save });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer));
      await Promise.resolve();
    });
    await act(async () => renderer.update(createElement(Consumer)));
    expect(load).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it('merges late hydration without overwriting immediate input', async () => {
    const persisted = setDraftField({ rows: {} }, 1, 'status', '', 'ABSENT');
    let resolveLoad!: (value: { envelope: ClassroomDraftEnvelope; fence: number }) => void;
    const base = createMemoryClassroomDraftStorage();
    const controlled: DraftStorageDriver = {
      ...base,
      load: () => new Promise((resolve) => { resolveLoad = resolve; }),
    };
    setClassroomDraftStorageForTests(controlled);
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(createElement(Consumer)); });
    await act(async () => {
      latest!.updatePayload((current) => setDraftField(current, 1, 'notes', '', 'Immediate'));
    });
    await act(async () => {
      resolveLoad({ envelope: { ...envelope(scope, persisted), storageRevision: 1 }, fence: 0 });
      await Promise.resolve();
    });
    expect(latest!.payload.rows['1'].status.local).toBe('ABSENT');
    expect(latest!.payload.rows['1'].notes.local).toBe('Immediate');
    expect(latest!.durablyPersisted).toBe(false);
    await act(async () => renderer.unmount());
  });

  it('reports storage and schema failures while retaining in-memory editing', async () => {
    const unavailable: DraftStorageDriver = {
      load: async () => { throw new Error('quota unavailable'); },
      save: async () => { throw new Error('quota unavailable'); },
      remove: async () => { throw new Error('quota unavailable'); },
      purgeUser: async () => undefined,
    };
    setClassroomDraftStorageForTests(unavailable);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer));
      await Promise.resolve();
    });
    expect(latest!.storageState).toBe('unavailable');
    await act(async () => latest!.updatePayload((current) => setDraftField(current, 1, 'notes', '', 'Still editable')));
    expect(latest!.payload.rows['1'].notes.local).toBe('Still editable');
    await act(async () => renderer.unmount());
  });

  it('leaves an incompatible domain payload stored and reports it for recovery', async () => {
    const storage = createMemoryClassroomDraftStorage();
    const payload = setDraftField({ rows: {} }, 1, 'unknown-field', '', 'value');
    await storage.save(envelope(scope, payload), 0, 0);
    setClassroomDraftStorageForTests(storage);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { validate: () => false }));
      await Promise.resolve();
    });
    expect(latest!.storageState).toBe('unavailable');
    expect(latest!.storageMessage).toMatch(/does not match/i);
    await expect(storage.load(scope)).resolves.toMatchObject({ envelope: { payload } });
    await act(async () => renderer.unmount());
  });

  it('keeps editing available after a quota-like write failure', async () => {
    const base = createMemoryClassroomDraftStorage();
    const quota: DraftStorageDriver = {
      ...base,
      save: async () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); },
    };
    setClassroomDraftStorageForTests(quota);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.updatePayload((current) => setDraftField(current, 1, 'notes', '', 'In memory'));
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(latest!.storageState).toBe('unavailable'));
    expect(latest!.payload.rows['1'].notes.local).toBe('In memory');
    await act(async () => renderer.unmount());
  });

  it('rejects late hydration after an account or workspace scope switch', async () => {
    const nextScope = { ...scope, userId: 99, organizationId: 100 };
    let resolveOld!: (value: { envelope: ClassroomDraftEnvelope | null; fence: number }) => void;
    const base = createMemoryClassroomDraftStorage();
    const controlled: DraftStorageDriver = {
      ...base,
      load: (requested) => requested.userId === scope.userId
        ? new Promise((resolve) => { resolveOld = resolve; })
        : base.load(requested),
    };
    setClassroomDraftStorageForTests(controlled);
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(createElement(Consumer)); });
    await act(async () => {
      renderer.update(createElement(Consumer, { targetScope: nextScope }));
      await Promise.resolve();
    });
    const oldPayload = setDraftField({ rows: {} }, 1, 'notes', '', 'Old account');
    await act(async () => {
      resolveOld({ envelope: envelope(scope, oldPayload), fence: 0 });
      await Promise.resolve();
    });
    expect(latest!.payload.rows).toEqual({});
    await act(async () => renderer.unmount());
  });

  it('reports a transactional conflict between two independently mounted editors', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    let first!: ReactTestRenderer;
    let second!: ReactTestRenderer;
    await act(async () => {
      first = create(createElement(NamedConsumer, { name: 'first' }));
      second = create(createElement(NamedConsumer, { name: 'second' }));
      await Promise.resolve();
    });
    await act(async () => {
      namedStates.get('first')!.updatePayload((current) => setDraftField(current, 1, 'notes', '', 'First tab'));
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(namedStates.get('first')!.storageState).toBe('saved'));
    await act(async () => {
      namedStates.get('second')!.updatePayload((current) => setDraftField(current, 1, 'notes', '', 'Second tab'));
      await vi.advanceTimersByTimeAsync(250);
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(namedStates.get('second')!.storageState).toBe('conflict'));
    await act(async () => { first.unmount(); second.unmount(); });
  });
});
