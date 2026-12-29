import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMemoryClassroomDraftStorage,
  setClassroomDraftStorageForTests,
  resetClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import { Task } from './TPControls';
import PlacementTeaching from './PlacementTeaching';
import type { PlacementSnapshot } from './placementApi';

const { capabilities, read, command } = vi.hoisted(() => ({
  command: vi.fn(),
  capabilities: vi.fn(),
  read: vi.fn(),
}));
vi.mock('./placementApi', () => ({ placementTeachingAPI: { capabilities, read, command } }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    capabilities: { authorization: { permission_keys: [] } },
    activeOrg: { id: 10 },
    user: { id: 1 },
    workspaceGeneration: 5,
  }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const snapshot: PlacementSnapshot = {
  placement_id: 1,
  environment_id: 2,
  school_name: 'West School',
  revision: 8,
  validated_at: 'today',
  activated_at: 'today',
  truncated_resources: [],
  resources: {
    class_subject: [{ id: 3, cohort_id: 11, subject_id: 12 }],
    cohort: [{ id: 11, name: 'Blue', academic_year_id: 9 }],
    subject: [{ id: 12, name: 'Music' }],
    term: [
      { id: 4, name: 'Summer', academic_year_id: 9, calendar_setup_completed_at: 'today' },
      { id: 5, name: 'Other year', academic_year_id: 10, calendar_setup_completed_at: 'today' },
    ],
  },
};
let root: ReactTestRenderer;
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15));
  });
}
async function choose() {
  await act(async () => {
    root = create(
      <QueryClientProvider client={new QueryClient()}>
        <PlacementTeaching snapshot={snapshot} enrollmentId={8} periodId={6} />
      </QueryClientProvider>,
    );
  });
  await act(async () =>
    root.root.findAllByType('select')[0].props.onChange({ target: { value: '3' } }),
  );
  expect(JSON.stringify(root.toJSON())).not.toContain('Other year');
  await act(async () =>
    root.root.findAllByType('select')[1].props.onChange({ target: { value: '4' } }),
  );
  await flush();
  await flush();
}
afterEach(async () => {
  await act(async () => root.unmount());
  resetClassroomDraftStorageForTests();
  vi.resetAllMocks();
});
describe('activated placement teaching', () => {
  it('waits for the concrete contract then renders only this classroom', async () => {
    capabilities.mockResolvedValue({
      environment_id: 2,
      commands: ['session_start'],
      restricted: { reports: 'Restricted' },
    });
    read.mockResolvedValue({
      environment_id: 2,
      results: [
        { id: 99, session_date: '2026-12-12', session_type: 'LESSON', status: 'SCHEDULED' },
      ],
      next_after: null,
    });
    await choose();
    expect(capabilities).toHaveBeenCalledWith({
      placementId: 1,
      environmentId: 2,
      enrollmentId: 8,
      periodId: 6,
      classSubjectId: 3,
      termId: 4,
    });
    expect(read).toHaveBeenCalledWith(capabilities.mock.calls[0][0], 'schedule', 0, undefined);
    expect(JSON.stringify(root.toJSON())).toContain('Scheduled');
  });
  it('limits commands and protects session identity through an uncertain replay', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    capabilities.mockResolvedValue({
      environment_id: 2,
      commands: ['session_start'],
      restricted: {},
    });
    read.mockResolvedValue({
      environment_id: 2,
      results: [
        { id: 44, session_date: '2026-12-12', session_type: 'LESSON', status: 'SCHEDULED' },
      ],
      next_after: null,
    });
    command
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({ mutation: { replayed: true } });
    await choose();
    expect(JSON.stringify(root.toJSON())).not.toContain('Cancel session');
    const click = async (label: string) => {
      await act(async () => {
        root.root
          .findAllByType('button')
          .find((b) => b.props.children === label)!
          .props.onClick();
      });
      await flush();
    };
    await click('Start session');
    expect(command.mock.calls[0]?.[1]).toMatchObject({
      operation_id: expect.any(String),
      expected_revision: 0,
      action: 'session_start',
      data: { id: 44 },
    });
    await click('Retry the same submission');
    expect(command.mock.calls[1]).toEqual(command.mock.calls[0]);
    expect(read).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(root.toJSON())).toContain('Earlier submission accepted');
  });
  it('requires the signed pacing preview and sends canonical range references', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    capabilities.mockResolvedValue({
      environment_id: 2,
      commands: ['scheme_plan', 'scheme_create'],
      restricted: {},
    });
    read.mockImplementation(async (_, resource) => ({
      environment_id: 2,
      next_after: null,
      results:
        resource === 'outcome'
          ? [{ id: 2, sub_strand_id: 52, sub_strand__strand_id: 99, sub_strand__name: 'Topic' }]
          : [],
    }));
    command
      .mockResolvedValueOnce({ acceptance: 'signed-plan', capacity: 10, planned_use: 7 })
      .mockResolvedValueOnce({ id: 3 });
    await choose();
    const click = async (label: string) => {
      await act(async () => {
        root.root
          .findAllByType('button')
          .find((b) => b.props.children === label)!
          .props.onClick();
      });
      await flush();
    };
    await click('Schemes');
    expect(JSON.stringify(root.toJSON())).not.toContain('Accept pacing and create scheme');
    const form = new FormData();
    for (const [k, v] of Object.entries({
      title: 'Biology',
      start: '52',
      end: '52',
      weekly: '3',
      minutes: '40',
    }))
      form.set(k, v);
    await act(async () => root.root.findByType(Task).props.submit(form));
    await flush();
    await click('Accept pacing and create scheme');
    expect(command.mock.calls[1][1]).toMatchObject({
      action: 'scheme_create',
      data: {
        title: 'Biology',
        lessons_per_week: 3,
        lesson_duration_minutes: 40,
        curriculum_range: {
          start_strand_id: 99,
          end_strand_id: 99,
          start_substrand_id: 52,
          end_substrand_id: 52,
          accepted_plan: 'signed-plan',
        },
      },
    });
  });
  it('uses the live score revision, filters changed rows and refreshes on conflict', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    capabilities.mockResolvedValue({
      environment_id: 2,
      commands: ['assessment_scores'],
      restricted: {},
    });
    const resources: Record<string, unknown[]> = {
      assessment: [
        {
          id: 8,
          name: 'Test',
          status: 'ACTIVE',
          score_revision: 7,
          evaluation_type: 'NUMERIC',
          total_marks: 100,
        },
      ],
      participants: [
        { id: 43, first_name: 'Ann' },
        { id: 44, first_name: 'Joe' },
      ],
      scores: [{ student_id: 44, score: 65 }],
    };
    read.mockImplementation(async (_, resource) => ({
      environment_id: 2,
      next_after: null,
      results: resources[resource] ?? [],
    }));
    command.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { code: 'revision_conflict', message: 'Review your changes.' } },
      },
    });
    await choose();
    for (const label of ['Assessments', 'Score register']) {
      await act(async () => {
        root.root
          .findAllByType('button')
          .find((b) => b.props.children === label)!
          .props.onClick();
      });
      await flush();
    }
    const form = new FormData();
    form.set('43', '0');
    form.set('44', '65');
    await act(async () => {
      root.root.findByType(Task).props.submit(form);
    });
    await flush();
    expect(command.mock.calls[0][1]).toMatchObject({
      action: 'assessment_scores',
      expected_revision: 7,
      data: { id: 8, scores: [{ student_id: 43, score: 0 }] },
    });
    expect(read.mock.calls.filter((c) => c[1] === 'scores' && c[3] === 8)).toHaveLength(2);
    expect(JSON.stringify(root.toJSON())).not.toContain('Retry the same submission');
  });
  it('never reads sessions for a mismatched environment', async () => {
    capabilities.mockResolvedValue({ environment_id: 21, commands: ['session_start'] });
    await choose();
    expect(read).not.toHaveBeenCalled();
  });
  it('drops capabilities after changing class', async () => {
    let done!: (data: unknown) => void;
    capabilities.mockImplementation(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    await choose();
    await act(async () =>
      root.root.findAllByType('select')[0].props.onChange({ target: { value: '0' } }),
    );
    done({ environment_id: 2, commands: ['session_start'], restricted: {} });
    await flush();
    expect(read).not.toHaveBeenCalled();
  });
});
