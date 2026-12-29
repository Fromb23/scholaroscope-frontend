import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import {
  createMemoryClassroomDraftStorage,
  setClassroomDraftStorageForTests,
  resetClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import SupervisionRoster from './SupervisionRoster';
import { ProfessionalRecords, StudentRecords } from './ProfessionalRecords';
import { oversightAPI, type Target } from './supervisionApi';
import { Task } from './TPControls';
import type { ReactNode } from 'react';

const { get, post, keys } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  keys: [] as string[],
}));
vi.mock('@/app/core/api/client', () => ({ apiClient: { get, post } }));
vi.mock('next/link', () => ({
  default: ({ children, ...props }: { children: ReactNode; href: string }) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock('@/app/components/ui/actions', () => ({
  ResponsiveActionSheet: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
}));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 2 },
    activeOrg: { id: 3 },
    workspaceGeneration: 4,
    capabilities: { authorization: { permission_keys: keys } },
  }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const target: Target = { period: 7, enrollment: 9, placement: 11, view: 'assigned' };
const prefix = '/teaching-practice/periods/7/';
const resources: Record<string, unknown[]> = {};
let root: ReactTestRenderer;
const view = () => JSON.stringify(root.toJSON());
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
async function render(children: ReactNode) {
  await act(async () => {
    root = create(<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>);
  });
  await flush();
}
async function choose(name: string, value: string) {
  await act(async () =>
    root.root
      .findAllByType('select')
      .find((s) => s.props.name === name)!
      .props.onChange({ target: { value } }),
  );
  await flush();
}
async function click(label: string) {
  await act(async () =>
    root.root
      .findAllByType('button')
      .find((b) => b.props.children === label)!
      .props.onClick(),
  );
  await flush();
}
async function submit(label: string, values: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  await act(async () => {
    root.root
      .findAllByType(Task)
      .find((t) => t.props.label === label)!
      .props.submit(form);
  });
  await flush();
}
const grant = (...names: string[]) => keys.push(...names.map((n) => 'teaching_practice.' + n));
beforeEach(() => {
  setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
  post.mockResolvedValue({ data: { mutation: { replayed: false } } });
  get.mockImplementation(async (url, { params }) => ({
    data: {
      results: resources[params.resource ?? params.resource_name ?? url] ?? [],
      next_after: null,
    },
  }));
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  keys.splice(0);
  for (const name of Object.keys(resources)) delete resources[name];
  vi.resetAllMocks();
  resetClassroomDraftStorageForTests();
});

describe('university supervision', () => {
  it('shows only zones in the selected region and keeps the selected parent for zone creation', async () => {
    grant('roster.view', 'history.view', 'allocation.manage');
    resources.regions = [
      { id: 12, code: 'N', name: 'North' },
      { id: 13, code: 'S', name: 'South' },
    ];
    resources.zones = [
      { id: 15, code: 'N1', name: 'North zone', region_id: 12 },
      { id: 16, code: 'S1', name: 'South zone', region_id: 13 },
    ];
    await render(
      <SupervisionRoster
        periods={[
          {
            id: 7,
            code: 'TP',
            name: 'Practice',
            status: 'ACTIVE',
            configuration_ready: true,
            starts_on: '2026-01-01',
            ends_on: '2026-12-31',
          },
        ]}
        initialTab="Areas and rules"
      />,
    );
    await choose('period', '7');
    expect(
      root.root
        .findAllByType('li')
        .map((node) => JSON.stringify(node.props.children))
        .join(' '),
    ).toContain('North zone');
    expect(
      root.root
        .findAllByType('li')
        .map((node) => JSON.stringify(node.props.children))
        .join(' '),
    ).not.toContain('South zone');
    await click('South · S');
    expect(
      root.root
        .findAllByType('li')
        .map((node) => JSON.stringify(node.props.children))
        .join(' '),
    ).toContain('South zone');
    expect(
      root.root
        .findAllByType('li')
        .map((node) => JSON.stringify(node.props.children))
        .join(' '),
    ).not.toContain('North zone');
    await act(async () =>
      root.root
        .findAllByType('button')
        .find(
          (b) =>
            Array.isArray(b.props.children) &&
            b.props.children.some(
              (child: unknown) => typeof child === 'string' && child.includes('Create zone'),
            ),
        )!
        .props.onClick(),
    );
    await flush();
    expect(
      root.root.findAllByType('select').find((s) => s.props.name === 'region')!.props.defaultValue,
    ).toBe(13);
    await submit('Save zone', { region: '13', code: 'S2', name: 'New zone' });
    expect(post).toHaveBeenCalledWith(
      prefix + 'allocation/',
      expect.objectContaining({
        action: 'zone',
        data: { region_id: 13, code: 'S2', name: 'New zone' },
      }),
    );
    await submit('Save allocation rule', {
      county: 'Nairobi',
      constituency: 'Westlands',
      zone: '16',
      reason: 'Correct placement',
    });
    expect(post).toHaveBeenCalledWith(
      prefix + 'allocation/',
      expect.objectContaining({
        action: 'rule',
        data: {
          county: 'Nairobi',
          constituency: 'Westlands',
          zone_id: 16,
          reason: 'Correct placement',
        },
      }),
    );
    expect(post.mock.calls.some(([, body]) => body.action === 'auto_allocate')).toBe(false);
  });
  it('discovers assigned periods and carries scoped filters and references into read-only evidence', async () => {
    grant('roster.view', 'evidence.view');
    resources.periods = [{ id: 7, name: 'Practicum', status: 'ACTIVE' }];
    resources[prefix + 'supervision-roster/'] = [
      {
        id: 9,
        name: 'Student teacher',
        campus: 'East',
        teaching_subjects: ['Music'],
        placement_readiness: 'TEACHING_ACTIVE',
        placement_id: 11,
      },
    ];
    resources.classes = [{ id: 12, cohort__name: 'Blue', subject__name: 'Music' }];
    resources.terms = [{ id: 13, name: 'January' }];
    resources.lesson = [{ id: 3, title: 'Performance lesson' }];
    await render(<SupervisionRoster periods={[]} />);
    await choose('period', '7');
    await submit('Search roster', { search: 'East' });
    expect(get).toHaveBeenCalledWith(prefix + 'supervision-roster/', {
      params: expect.objectContaining({ search: 'East', after: 0 }),
    });
    expect(view()).not.toContain('Evaluation policy');
    await click('View student teacher');
    await click('Teaching evidence');
    await choose('class', '12');
    await choose('term', '13');
    expect(get).toHaveBeenCalledWith(prefix + 'placements/11/evidence/', {
      params: { class_subject_id: 12, term_id: 13, resource: 'lesson', after: 0 },
    });
    expect(view()).toContain('Performance lesson');
    expect(get.mock.calls.every(([url]) => !url.includes('/teaching/'))).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });
  it('allocates by exact zone, using a discovered lecturer and only the matching scope field', async () => {
    grant('roster.view', 'history.view', 'allocation.manage');
    resources.zones = [{ id: 15, code: 'S2', name: 'South', region_id: 12 }];
    resources.lecturers = [{ id: 18, display_name_snapshot: 'Dr Lecturer' }];
    await render(
      <SupervisionRoster
        periods={[
          {
            id: 7,
            code: 'TP',
            name: 'Practice',
            status: 'ACTIVE',
            configuration_ready: true,
            starts_on: '2026-01-01',
            ends_on: '2026-12-31',
          },
        ]}
      />,
    );
    await choose('period', '7');
    await click('Supervisors');
    await choose('scope', 'ZONE');
    expect(view()).toContain('Dr Lecturer');
    await submit('Assign lecturer', { lecturer: '18', target: '15' });
    expect(post).toHaveBeenCalledWith(prefix + 'allocation/', {
      action: 'assign',
      operation_id: expect.any(String),
      data: { scope: 'ZONE', supervisor_id: 18, zone_id: 15 },
    });
  });
  it('restricts coordinator access to explicit history without evaluator actions', async () => {
    grant('roster.view', 'history.view', 'allocation.manage');
    resources.visits = [{ id: 15, status: 'COMPLETED' }];
    await render(<ProfessionalRecords target={{ ...target, view: 'history' }} />);
    await click('Visits');
    expect(get).toHaveBeenCalledWith(prefix + 'placements/11/supervision-records/', {
      params: { historical: true, resource: 'visits', after: 0 },
    });
    expect(view()).not.toContain('Teaching evidence');
    expect(view()).not.toContain('Create evaluation draft');
    expect(view()).not.toContain('Create visit draft');
  });
  it('schedules only under a matching responsibility, using the returned revision and explicit local conversion', async () => {
    grant('supervision.manage', 'roster.view');
    resources.responsibilities = [{ id: 6, scope: 'REGION' }];
    resources.visits = [
      { id: 16, assignment_id: 6, status: 'DRAFT', revision: 4 },
      { id: 17, assignment_id: 7, status: 'DRAFT', revision: 1 },
    ];
    await render(<ProfessionalRecords target={target} />);
    await click('Visits');
    expect(
      root.root.findAllByType(Task).filter((t) => t.props.label === 'Schedule visit'),
    ).toHaveLength(1);
    await submit('Schedule visit', {
      scheduled_start: '2026-12-15T11:00',
      scheduled_end: '2026-12-15T12:00',
    });
    expect(post).toHaveBeenCalledWith(prefix + 'supervisions/', {
      placement_id: 11,
      assignment_id: 6,
      expected_revision: 4,
      operation_id: expect.any(String),
      action: 'schedule',
      data: {
        id: 16,
        scheduled_start: new Date('2026-12-15T11:00').toISOString(),
        scheduled_end: new Date('2026-12-15T12:00').toISOString(),
      },
    });
  });
  it('keeps finalization and release distinct and requires the observing assignment', async () => {
    grant('evaluation.manage', 'evaluation.release', 'roster.view');
    resources.responsibilities = [{ id: 6, scope: 'PERIOD' }];
    resources.visits = [{ id: 16, assignment_id: 6, status: 'COMPLETED' }];
    resources.evaluations = [
      {
        id: 19,
        supervision_id: 16,
        version: 1,
        revision: 3,
        feedback: 'Saved evaluation',
        observations: {},
        responses: {},
        rubric_snapshot: {},
      },
    ];
    await render(<ProfessionalRecords target={target} />);
    await click('Visits');
    expect(view()).not.toContain('Release feedback to student teacher');
    await submit('Finalize saved evaluation');
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(prefix + 'evaluations/', {
      operation_id: expect.any(String),
      action: 'finalize',
      supervision_id: 16,
      expected_revision: 3,
      data: { id: 19 },
    });
  });
  it('only shows released self feedback and never requests evidence through student records', async () => {
    grant('progress.view');
    resources.mine = [
      {
        id: 11,
        enrollment_id: 9,
        enrollment__period_id: 7,
        status: 'ENDED',
        school_name_snapshot: 'West',
      },
    ];
    resources.evaluations = [
      { id: 1, feedback: 'Hidden feedback', finalized_at: 'today' },
      { id: 2, feedback: 'Released version', finalized_at: 'today', released_at: 'today' },
    ];
    await render(<StudentRecords />);
    await choose('placement', '11');
    await click('Released feedback');
    expect(view()).toContain('Released version');
    expect(view()).not.toContain('Hidden feedback');
    expect(view()).not.toContain('Teaching evidence');
  });
  it('uses exact allocation and immutable portfolio shapes without teaching actor fields', async () => {
    await oversightAPI.allocate(7, {
      operation_id: 'assign',
      action: 'assign',
      expected_revision: 0,
      data: { scope: 'ZONE', supervisor_id: 10, zone_id: 20 },
    });
    expect(post).toHaveBeenCalledWith(prefix + 'allocation/', {
      operation_id: 'assign',
      action: 'assign',
      data: { scope: 'ZONE', supervisor_id: 10, zone_id: 20 },
    });
    const artifacts = [{ kind: 'session', id: 1, class_subject_id: 12, term_id: 13 }];
    await oversightAPI.professional(
      { ...target, view: 'self' },
      {
        operation_id: 'submit',
        action: 'portfolios',
        expected_revision: 0,
        data: { artifacts, content: 'Portfolio' },
      },
    );
    expect(post).toHaveBeenCalledWith(prefix + 'portfolios/', {
      operation_id: 'submit',
      placement_id: 11,
      artifacts,
      content: 'Portfolio',
    });
  });
});
