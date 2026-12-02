import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
  type DraftStorageDriver,
} from '@/app/core/drafts/classroomDraft';
import { useProtectedCommand } from './useProtectedCommand';

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 4 },
    activeOrg: { id: 8 },
    workspaceGeneration: 1,
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

type Command = {
  operation_id: string;
  expected_revision: number;
  value: string;
};

type State = ReturnType<typeof useProtectedCommand<Command, { accepted: boolean }>>;
let latest: State | null = null;

function Consumer({ execute }: { execute: (content: Command) => Promise<{ accepted: boolean }> }) {
  const state = useProtectedCommand<Command, { accepted: boolean }>({
    domain: 'learner-transition',
    recordId: 31,
    execute,
  });
  useEffect(() => { latest = state; }, [state]);
  return createElement('protected-command-consumer');
}

describe('protected command persistence', () => {
  beforeEach(() => {
    latest = null;
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
  });

  afterEach(() => resetClassroomDraftStorageForTests());

  it('sends nothing when the exact pending snapshot cannot be persisted', async () => {
    const base = createMemoryClassroomDraftStorage();
    let storageAvailable = false;
    const unavailable: DraftStorageDriver = {
      ...base,
      save: async (...args) => {
        if (!storageAvailable) throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return base.save(...args);
      },
    };
    setClassroomDraftStorageForTests(unavailable);
    const execute = vi.fn().mockResolvedValue({ accepted: true });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { execute }));
      await Promise.resolve();
    });

    let captured!: Command;
    let failure: unknown;
    await act(async () => {
      try {
        await latest!.submit((operationId) => {
          captured = { operation_id: operationId, expected_revision: 7, value: 'original' };
          return captured;
        });
      } catch (error) {
        failure = error;
      }
    });
    expect(failure).toBeInstanceOf(Error);
    expect(execute).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(latest!.hasPendingOperation).toBe(true));
    storageAvailable = true;
    await act(async () => { await latest!.resolvePendingOperation(); });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(captured);
    await act(async () => renderer.unmount());
  });

  it('restores and retries the immutable command after an ambiguous outcome', async () => {
    const storage = createMemoryClassroomDraftStorage();
    setClassroomDraftStorageForTests(storage);
    const firstExecute = vi.fn().mockRejectedValue(new Error('connection lost'));
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { execute: firstExecute }));
      await Promise.resolve();
    });
    let captured!: Command;
    let failure: unknown;
    await act(async () => {
      try {
        await latest!.submit((operationId) => {
          captured = { operation_id: operationId, expected_revision: 3, value: 'original' };
          return captured;
        });
      } catch (error) {
        failure = error;
      }
    });
    expect(failure).toEqual(new Error('connection lost'));
    await vi.waitFor(() => expect(latest!.hasPendingOperation).toBe(true));
    await act(async () => renderer.unmount());

    const retryExecute = vi.fn().mockResolvedValue({ accepted: true });
    latest = null;
    await act(async () => {
      renderer = create(createElement(Consumer, { execute: retryExecute }));
      await Promise.resolve();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(latest?.hasPendingOperation).toBe(true));
    await act(async () => { await latest!.resolvePendingOperation(); });
    expect(retryExecute).toHaveBeenCalledWith(captured);
    expect(latest!.hasPendingOperation).toBe(false);
    await act(async () => renderer.unmount());
  });
});
