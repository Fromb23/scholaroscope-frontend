import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMemoryClassroomDraftStorage,
  setClassroomDraftStorageForTests,
  resetClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import PlacementTeaching from './PlacementTeaching';
import type { PlacementSnapshot } from './placementApi';

const { capabilities, read, command } = vi.hoisted(() => ({
  command: vi.fn(),
  capabilities: vi.fn(),
  read: vi.fn(),
}));
vi.mock('./placementApi', () => ({ placementTeachingAPI: { capabilities, read, command } }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ activeOrg: { id: 10 }, user: { id: 1 }, workspaceGeneration: 5 }),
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
