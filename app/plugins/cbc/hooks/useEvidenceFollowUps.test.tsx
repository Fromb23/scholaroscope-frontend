import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, useEffect, type ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { assignmentsAPI } from '@/app/core/api/assignments';
import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import { evidenceFollowUpAPI, type EvidenceFollowUp } from '../api/evidenceFollowUps';
import { EvidenceFollowUps } from '../components/evidence/EvidenceFollowUps';
import type { EvidenceRecord } from '../types/cbc';
import { useEvidenceFollowUps } from './useEvidenceFollowUps';

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 7 }, activeOrg: { id: 9 }, workspaceGeneration: 1,
    capabilities: { authorization: { permission_keys: ['assessments.manage'] } },
  }),
}));
vi.mock('@/app/core/api/assignments', () => ({
  assignmentsAPI: { list: vi.fn() },
}));
vi.mock('../api/evidenceFollowUps', () => ({
  evidenceFollowUpAPI: { list: vi.fn(), confirm: vi.fn(), link: vi.fn() },
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const original: EvidenceFollowUp = {
  id: 16,
  student_id: 24,
  student_name: 'Learner',
  learning_outcome_id: 3,
  specific_skill: 'Equivalent fractions',
  status: 'PENDING',
  linked_follow_up_source: {},
  resolution_recheck_required: false,
  revision: 5,
};

let state: ReturnType<typeof useEvidenceFollowUps>;

async function mount(element: ReactElement = createElement(Consumer)) {
  let view!: ReactTestRenderer;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    view = create(createElement(QueryClientProvider, { client }, element));
  });
  return view;
}

function Consumer() {
  const current = useEvidenceFollowUps(2, 3);
  useEffect(() => { state = current; }, [current]);
  return null;
}

describe('CBC follow-up command recovery', () => {
  afterEach(() => {
    vi.resetAllMocks();
    resetClassroomDraftStorageForTests();
  });

  it.each(['confirm', 'link'] as const)(
    'restores the exact %s after reload and refreshes current data after replay',
    async (kind) => {
      setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
      const list = vi.mocked(evidenceFollowUpAPI.list).mockResolvedValue([original]);
      const execute = vi.mocked(evidenceFollowUpAPI[kind]);
      execute.mockRejectedValueOnce(new Error('Response lost'));
      vi.mocked(evidenceFollowUpAPI.confirm).mockResolvedValue({ resolved_count: 1, revisions: { '16': 6 } });
      vi.mocked(evidenceFollowUpAPI.link).mockResolvedValue({
        linked_follow_up_source: { source_type: 'ASSESSMENT', source_id: 41 },
        revision: 6,
      });

      let view = await mount();
      await vi.waitFor(() => expect(state.rows).toEqual([original]));
      await act(async () => {
        await expect(state.save.mutateAsync({
          row: original,
          intent: kind === 'confirm'
            ? { kind, evidenceId: 40, evidenceRevision: 2 }
            : { kind, source_type: 'ASSESSMENT', source_id: 41 },
        })).rejects.toThrow('Response lost');
      });
      const firstAttempt = execute.mock.calls[0];
      expect(firstAttempt).toBeDefined();
      await act(async () => view.unmount());

      const closed: EvidenceFollowUp = {
        ...original, status: 'RESOLVED', revision: 7, resolution_recheck_required: true,
      };
      const corrected = { ...closed, revision: 8 };
      list.mockResolvedValueOnce([closed]).mockResolvedValue([corrected]);
      view = await mount();
      await vi.waitFor(() => {
        expect(state.rows).toEqual([closed]);
        expect(state.hasPendingOperation).toBe(true);
      });
      await act(async () => { await state.save.mutateAsync(null); });
      await vi.waitFor(() => expect(state.rows).toEqual([corrected]));
      expect(execute.mock.calls).toEqual([firstAttempt, firstAttempt]);
      expect(state.hasPendingOperation).toBe(false);
      await act(async () => view.unmount());
    },
  );

  it.each([false, true])('preserves input on a rejected recovery, with newer edits = %s', async (newer) => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    vi.mocked(assignmentsAPI.list).mockResolvedValue([]);
    vi.mocked(evidenceFollowUpAPI.list).mockResolvedValue([original]);
    vi.mocked(evidenceFollowUpAPI.confirm)
      .mockRejectedValueOnce(new Error('Response lost'))
      .mockRejectedValueOnce(Object.assign(new Error('Follow-up changed'), { response: { status: 409 } }));
    let view = await mount();
    await act(async () => {
      await expect(state.save.mutateAsync({
        row: original, intent: { kind: 'confirm', evidenceId: 40, evidenceRevision: 2 },
      })).rejects.toThrow('Response lost');
    });
    await act(async () => view.unmount());

    const evidence = [40, 41].map(id => ({
      id, revision: 2, observed_at: '2026-05-12', narrative: `Observation ${id}`,
    } as EvidenceRecord));
    view = await mount(createElement(EvidenceFollowUps, {
      cohortSubjectId: 2, outcomeId: 3,
      evidenceByStudent: new Map([[original.student_id, evidence]]),
      refreshEvidence: async () => true,
    }));
    const button = (label: string) => view.root.findAllByType('button')
      .find(element => element.children.includes(label));
    await vi.waitFor(() => {
      expect(button('Resolve pending save')).toBeDefined();
      expect(view.root.findAllByType('select')).toHaveLength(1);
    });
    if (newer) {
      await act(async () => {
        view.root.findAllByType('select')[0].props.onChange({ target: { value: '16' } });
      });
      await act(async () => {
        view.root.findAllByType('select')[1].props.onChange({ target: { value: '41' } });
      });
    }
    await act(async () => { button('Resolve pending save')!.props.onClick(); });
    await vi.waitFor(() => expect(button('Refresh follow-ups for review')).toBeDefined());
    expect(view.root.findAllByType('select')[1].props.value).toBe(newer ? '41' : '40');
    expect(button('Confirm resolution')?.props.disabled).toBe(true);
    await act(async () => view.unmount());
  });
});
