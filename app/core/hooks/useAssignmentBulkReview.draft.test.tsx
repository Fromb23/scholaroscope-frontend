import { createElement, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import { useAssignmentBulkReview, useSaveAssignmentGroupWorkReview } from './useAssignments';

const mocks = vi.hoisted(() => ({ bulkReview: vi.fn(), groupReview: vi.fn() }));

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 5 },
    activeOrg: { id: 7 },
    workspaceGeneration: 2,
  }),
}));

vi.mock('@/app/core/api/assignments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/core/api/assignments')>();
  return {
    ...actual,
    assignmentsAPI: { ...actual.assignmentsAPI, bulkReview: mocks.bulkReview },
    assignmentGroupAPI: { ...actual.assignmentGroupAPI, saveWorkReview: mocks.groupReview },
  };
});

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

type State = ReturnType<typeof useAssignmentBulkReview>;
let latest: State | null = null;

function Consumer() {
  const state = useAssignmentBulkReview(41, 3);
  useEffect(() => { latest = state; }, [state]);
  return createElement('assignment-marking-draft-consumer');
}

function GroupConsumer() {
  const state = useSaveAssignmentGroupWorkReview(41, 77, 3);
  useEffect(() => { latestGroup = state; }, [state]);
  return createElement('assignment-group-marking-draft-consumer');
}

type GroupState = ReturnType<typeof useSaveAssignmentGroupWorkReview>;
let latestGroup: GroupState | null = null;

function mount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return create(createElement(QueryClientProvider, { client: queryClient }, createElement(Consumer)));
}

function mountGroup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return create(createElement(QueryClientProvider, { client: queryClient }, createElement(GroupConsumer)));
}

const request = {
  assignmentId: 41,
  data: {
    submission_ids: [91],
    evaluation_type: 'NUMERIC' as const,
    expected_revision: 3,
    numeric_score: 8,
    narrative: 'Good work.',
  },
};

const response = {
  delivery_mode: 'INDIVIDUAL' as const,
  affected_count: 1,
  changed_count: 1,
  evaluations: [],
  marking_revision: 4,
};

describe('assignment marking durable operation integration', () => {
  beforeEach(() => {
    latest = null;
    latestGroup = null;
    mocks.bulkReview.mockReset();
    mocks.groupReview.mockReset();
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
  });

  afterEach(() => resetClassroomDraftStorageForTests());

  it('sends no marking request until the exact operation can be persisted', async () => {
    const memory = createMemoryClassroomDraftStorage();
    let storageAvailable = false;
    setClassroomDraftStorageForTests({
      ...memory,
      save: async (...args) => {
        if (!storageAvailable) throw new Error('Device storage failed.');
        return memory.save(...args);
      },
    });
    mocks.bulkReview.mockResolvedValue(response);
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = mount(); await Promise.resolve(); });

    await act(async () => { await expect(latest!.mutateAsync(request)).rejects.toThrow(/storage/i); });
    await act(async () => { await expect(latest!.mutateAsync(request)).rejects.toThrow(/storage/i); });
    expect(mocks.bulkReview).not.toHaveBeenCalled();
    expect(latest!.hasPendingOperation).toBe(true);

    storageAvailable = true;
    await act(async () => { await latest!.mutateAsync(request); });
    expect(mocks.bulkReview).toHaveBeenCalledTimes(1);
    const sent = mocks.bulkReview.mock.calls[0];
    expect(sent[0]).toBe(41);
    expect(sent[1]).toEqual(expect.objectContaining({
      expected_revision: 3,
      submission_ids: [91],
      numeric_score: 8,
      operation_id: expect.any(String),
    }));
    await act(async () => renderer.unmount());
  });

  it('restores and manually resolves the exact uncertain operation after reload', async () => {
    mocks.bulkReview.mockRejectedValueOnce({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = mount(); await Promise.resolve(); });
    await act(async () => { await expect(latest!.mutateAsync(request)).rejects.toBeTruthy(); });
    const firstContent = mocks.bulkReview.mock.calls[0];
    expect(latest!.hasPendingOperation).toBe(true);
    await act(async () => renderer.unmount());

    latest = null;
    mocks.bulkReview.mockResolvedValue(response);
    await act(async () => { renderer = mount(); await Promise.resolve(); });
    await vi.waitFor(() => expect(latest!.hasPendingOperation).toBe(true));
    await act(async () => { await latest!.resolvePendingOperation(); });
    expect(mocks.bulkReview.mock.calls[1]).toEqual(firstContent);
    expect(latest!.hasPendingOperation).toBe(false);
    await act(async () => renderer.unmount());
  });

  it('protects and restores an uncertain instructor group review', async () => {
    const groupRequest = {
      groupId: 77,
      data: {
        action: 'COMPLETE' as const,
        evaluation_type: 'RUBRIC' as const,
        rubric_level: 9,
        narrative: 'Shared reasoning.',
      },
    };
    const groupResponse = {
      group: { id: 77, assignment: 41 },
      submitted_group_work: null,
      evaluation: null,
      created_compatibility_record: false,
      marking_revision: 4,
    };
    mocks.groupReview.mockRejectedValueOnce({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = mountGroup(); await Promise.resolve(); });
    await act(async () => { await expect(latestGroup!.mutateAsync(groupRequest)).rejects.toBeTruthy(); });
    const exact = mocks.groupReview.mock.calls[0];
    expect(latestGroup!.hasPendingOperation).toBe(true);
    await act(async () => renderer.unmount());

    latestGroup = null;
    mocks.groupReview.mockResolvedValue(groupResponse);
    await act(async () => { renderer = mountGroup(); await Promise.resolve(); });
    await vi.waitFor(() => expect(latestGroup!.hasPendingOperation).toBe(true));
    await act(async () => { await latestGroup!.resolvePendingOperation(); });
    expect(mocks.groupReview.mock.calls[1]).toEqual(exact);
    expect(latestGroup!.hasPendingOperation).toBe(false);
    await act(async () => renderer.unmount());
  });
});
