import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { useGenerateScheme } from './useSchemes';
import {
  createMemoryClassroomDraftStorage,
  setClassroomDraftStorageForTests,
  resetClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
const api = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 }, activeOrg: { id: 2 }, workspaceGeneration: 1 }),
}));
vi.mock('@/app/core/api/schemes', () => ({
  schemesAPI: { generateScheme: (...args: unknown[]) => api.generate(...args) },
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let latest: ReturnType<typeof useGenerateScheme>;
function Consumer() {
  const state = useGenerateScheme('draft-10-20');
  useEffect(() => {
    latest = state;
  });
  return null;
}
beforeEach(() => {
  api.generate.mockReset();
  setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
});
afterEach(() => resetClassroomDraftStorageForTests());
it('restores an uncertain exact generation command without automatic submission', async () => {
  api.generate.mockRejectedValueOnce(new Error('connection lost'));
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(Consumer));
  });
  const payload = {
    term: 20,
    cohort_subject: 10,
    lessons_per_week: 5,
    curriculum_range: {
      sequence: [
        {
          entry_id: 'range',
          sub_strand_id: 31,
          coverage_state: 'COVERAGE_UNKNOWN' as const,
          deferred: false,
        },
      ],
    },
  };
  await act(async () => {
    await latest.generateScheme(payload).catch(() => {});
  });
  const exact = api.generate.mock.calls[0][0];
  expect(exact.operation_id).toBeTruthy();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 230));
  });
  await act(async () => view.unmount());
  await act(async () => {
    view = create(createElement(Consumer));
  });
  expect(latest.hasPendingOperation).toBe(true);
  expect(api.generate).toHaveBeenCalledTimes(1);
  api.generate.mockResolvedValueOnce({ job_id: 'accepted-job', status: 'QUEUED' });
  await act(async () => {
    await latest.recoverPending();
  });
  expect(api.generate.mock.calls[1][0]).toEqual(exact);
  expect(latest.hasPendingOperation).toBe(false);
  await act(async () => view.unmount());
});
