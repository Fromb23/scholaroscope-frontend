import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { CreateSchemePage } from './CreateSchemePage';
import {
  classroomDraftKey,
  createMemoryClassroomDraftStorage,
  setClassroomDraftStorageForTests,
  resetClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
const state = vi.hoisted(() => ({
  actor: 1,
  org: 2,
  generation: 1,
  query: new URLSearchParams('cohort_subject=10&term=20'),
  push: vi.fn(),
  generate: vi.fn(),
  plan: vi.fn(),
  job: vi.fn(),
  term: {
    id: 20,
    name: 'Term 1',
    academic_year_name: '2026',
    start_date: '2026-01-05',
    end_date: '2026-02-01',
    week_count: 4,
    configuration_state: 'SETUP_LOCKED',
  },
  curricula: [{ id: 3, name: 'CBC', is_active: true }],
  subjects: [{ id: 4, name: 'Science', curriculum: 3 }],
  assignments: [
    {
      cohort_subject_id: 10,
      cohort_name: 'Class A',
      subject_id: 4,
      subject_name: 'Science',
      curriculum_id: 3,
      curriculum_type: 'CBC',
      level: 'Grade 7',
      academic_year_id: 5,
      academic_year_name: '2026',
    },
  ],
  strands: [
    {
      id: 30,
      name: 'Strand',
      is_operational_source: true,
      sub_strands: [
        { id: 31, name: 'Topic A', sequence: 1 },
        { id: 32, name: 'Topic B', sequence: 2 },
      ],
    },
  ],
  classes: [{ id: 10, eligible: true, cohort_name: 'Class A' }],
  events: [] as object[],
  canManageCalendar: false,
  selfManaged: false,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
  usePathname: () => '/schemes/new',
  useSearchParams: () => state.query,
}));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: state.actor },
    activeOrg: { id: state.org },
    workspaceGeneration: state.generation,
    capabilities: {
      can_teach: true,
      can_manage_academic_setup: state.canManageCalendar,
      is_workspace_owner: state.selfManaged,
      workspace_behavior: state.selfManaged ? 'SELF_MANAGED' : 'INSTITUTION',
    },
    activeOperatingContext: 'MY_TEACHING',
  }),
}));
vi.mock('@/app/core/hooks/useAcademic', () => ({
  useCurricula: () => ({ curricula: state.curricula }),
  useSubjects: () => ({ subjects: state.subjects }),
  useTermCalendarEvents: () => ({ events: state.events }),
  useAcademicLifecycleContext: () => ({ data: { mode: 'ACTIVE_TERM', term: state.term } }),
}));
vi.mock('@/app/core/hooks/useInstructorCohortAccess', () => ({
  useInstructorCohortAccess: () => ({ assignments: state.assignments }),
}));
vi.mock('@/app/core/hooks/useSchemes', () => ({
  useGenerateScheme: () => ({
    generateScheme: state.generate,
    clearError: () => {},
    hasPendingOperation: false,
  }),
  useSchemeSubjectStrands: () => ({ strands: state.strands }),
  useSchemeCapacity: () => ({
    data: {
      capacity: 20,
      policy: {},
      weeks: [
        {
          week_number: 1,
          baseline: 20,
          available: 20,
          lost: 0,
          method: 'ESTIMATED',
          events: [],
          ambiguities: [],
        },
      ],
    },
  }),
  useSchemePlanningTerms: () => ({ data: [state.term] }),
}));
vi.mock('@/app/core/api/schemes', () => ({
  schemesAPI: {
    getGenerationCompatibleCohortSubjects: async () => state.classes,
    planScheme: (...args: unknown[]) => state.plan(...args),
    getGenerationJob: (...args: unknown[]) => state.job(...args),
  },
}));
vi.mock('@/app/core/components/assistant/useAssistantPageContext', () => ({
  useAssistantPageContext: () => {},
}));
vi.mock('./CarryForwardSuggestions', () => ({ CarryForwardSuggestions: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let storage: ReturnType<typeof createMemoryClassroomDraftStorage>;
beforeEach(() => {
  state.actor = 1;
  state.canManageCalendar = false;
  state.selfManaged = false;
  state.term.configuration_state = 'SETUP_LOCKED';
  state.org = 2;
  state.generation = 1;
  state.generate.mockReset();
  state.push.mockReset();
  state.plan.mockReset();
  state.job.mockReset();
  storage = createMemoryClassroomDraftStorage();
  setClassroomDraftStorageForTests(storage);
  vi.stubGlobal('document', {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    documentElement: { style: { setProperty: vi.fn(), removeProperty: vi.fn() } },
    getElementById: () => null,
  });
  vi.stubGlobal('window', {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    requestAnimationFrame: (fn: () => void) => fn(),
    confirm: vi.fn(() => true),
  });
});
afterEach(() => {
  resetClassroomDraftStorageForTests();
  vi.unstubAllGlobals();
});
it('saves the calendar recovery draft and restores Step 2 after setup', async () => {
  state.canManageCalendar = true;
  state.selfManaged = true;
  state.term.configuration_state = 'SETUP_OPEN';
  await seed(2);
  let view = await mount();
  const link = view.root
    .findAllByType('a')
    .find((row) => String(row.props.href).startsWith('/academic/terms?'))!;
  expect(link.props.href).toContain('term=20');
  await act(async () => link.props.onClick({ preventDefault: vi.fn() }));
  expect(state.push).toHaveBeenCalledWith(link.props.href);
  await act(async () => view.unmount());
  state.term.configuration_state = 'SETUP_LOCKED';
  view = await mount();
  expect(JSON.stringify(view.toJSON())).toContain('Step 2:');
  expect(JSON.stringify(view.toJSON())).toContain('My recovered title');
  expect(state.generate).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});
it('does not offer institutional instructors a calendar management link', async () => {
  state.term.configuration_state = 'SETUP_OPEN';
  await seed(2);
  const view = await mount();
  expect(
    view.root
      .findAllByType('a')
      .filter((row) => String(row.props.href).startsWith('/academic/terms?')),
  ).toHaveLength(0);
  await act(async () => view.unmount());
});
async function seed(step: number, extra = {}) {
  const scope = {
    userId: 1,
    organizationId: 2,
    domain: 'scheme-creation' as const,
    recordId: 'create:default:10:20',
  };
  await storage.save(
    {
      schemaVersion: 1,
      key: classroomDraftKey(scope),
      scope,
      storageRevision: 0,
      localRevision: 1,
      updatedAt: new Date().toISOString(),
      payload: {
        rows: {
          wizard: {
            state: {
              base: null,
              local: {
                currentStep: step,
                selectedCurriculumId: '3',
                selectedAcademicYearId: '5',
                selectedSubjectId: '4',
                selectedLevelLabel: 'Grade 7',
                selectedCohortSubjectId: '10',
                selectedApplicationIds: [10],
                selectedTeacherId: '1',
                title: 'My recovered title',
                titleTouched: true,
                lessonsPerWeek: '5',
                lessonDurationMinutes: '45',
                weeklyTeachingLoadConfirmed: true,
                startStrandId: '30',
                startSubStrandId: '31',
                endStrandId: '30',
                endSubStrandId: '32',
                contentSequence: [
                  {
                    entry_id: 'range-31',
                    origin: 'RANGE',
                    sub_strand_id: 31,
                    estimated_lessons: 2,
                    deferred: false,
                    coverage_state: 'COVERAGE_UNKNOWN',
                  },
                ],
                ...extra,
              },
            },
          },
        },
      },
    },
    0,
    0,
  );
}
async function mount() {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(CreateSchemePage));
  });
  return view;
}
it.each([2, 3, 4])(
  'restores step %s before defaults can overwrite recovered inputs',
  async (step) => {
    await seed(step);
    const view = await mount();
    expect(JSON.stringify(view.toJSON())).toContain('My recovered title');
    expect(JSON.stringify(view.toJSON())).toContain(`Step ${step}:`);
    expect(state.generate).not.toHaveBeenCalled();
    if (step === 3) expect(JSON.stringify(view.toJSON())).toContain('Topic A');
    await act(async () => view.unmount());
  },
);
it('isolates restored input by actor and workspace', async () => {
  await seed(3);
  state.actor = 9;
  state.org = 12;
  state.generation++;
  const view = await mount();
  expect(JSON.stringify(view.toJSON())).not.toContain('My recovered title');
  expect(JSON.stringify(view.toJSON())).toContain('Step 1:');
  await act(async () => view.unmount());
});
it('recovers an accepted job without submitting generation again', async () => {
  await seed(4, { acceptedJobId: 'accepted-job' });
  state.job.mockResolvedValue({
    job_id: 'accepted-job',
    status: 'COMPLETED',
    result_payload: { scheme: { id: 88 } },
    error_payload: {},
  });
  const view = await mount();
  const recover = view.root
    .findAllByType('button')
    .find((button) => button.children.join('') === 'Recover accepted generation')!;
  await act(async () => recover.props.onClick());
  expect(state.job).toHaveBeenCalledWith('accepted-job', expect.any(AbortSignal));
  expect(state.generate).not.toHaveBeenCalled();
  expect(state.push).toHaveBeenCalledWith('/schemes/88');
  await act(async () => view.unmount());
});
it('retains range topics when adding compatible content', async () => {
  await seed(3);
  const view = await mount();
  const add = view.root
    .findAllByType('select')
    .find(
      (select) =>
        select.props.value === '' &&
        select
          .findAllByType('option')
          .some((option) => option.children.join('') === 'Choose a topic to append'),
    )!;
  await act(async () => add.props.onChange({ target: { value: '32' } }));
  expect(JSON.stringify(view.toJSON())).toContain('Topic A');
  expect(JSON.stringify(view.toJSON())).toContain('Topic B');
  await act(async () => view.unmount());
});
it('reviews the server sequence and submits exactly that accepted plan', async () => {
  await seed(3);
  const sequence = [31, 32].map((id) => ({
    entry_id: `range-${id}`,
    origin: 'RANGE',
    sub_strand_id: id,
    estimated_lessons: 2,
    deferred: id === 32,
    coverage_state: 'COVERAGE_UNKNOWN',
  }));
  const plan = {
    identity: 'reviewed',
    acceptance: 'signed-plan',
    sequence,
    capacity: 20,
    planned_use: 2,
    flexible_slots: Array.from({ length: 18 }, (_, index) => ({
      week_number: 1,
      lesson: index + 3,
    })),
    carry_forward: [{ entry_id: 'range-32', topic: 'Topic B', lessons: 2 }],
    progression: [
      { entry_id: 'range-31', week_number: 1, lesson: 1, topic: 'Topic A', focus: 'Explore' },
    ],
    assumptions: ['Suggested pacing'],
  };
  state.plan.mockResolvedValue(plan);
  state.generate.mockResolvedValue({
    job_id: 'new-job',
    status: 'COMPLETED',
    result_payload: { scheme: { id: 90 } },
    error_payload: {},
  });
  let view = await mount();
  const button = (label: string) =>
    view.root.findAllByType('button').find((row) => row.children.some((child) => child === label))!;
  await act(async () => button('Draft pacing').props.onClick());
  expect(JSON.stringify(view.toJSON())).toContain('Carry forward');
  const acceptance = view.root
    .findAllByType('input')
    .find(
      (row) =>
        row.props.type === 'checkbox' &&
        row.parent?.children.some(
          (child) => typeof child === 'string' && child.includes('Accept this pacing'),
        ),
    )!;
  expect(acceptance.props.checked).toBe(false);
  expect(button('Next').props.disabled).toBe(true);
  await act(async () => button('Next').props.onClick());
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  expect(state.generate).not.toHaveBeenCalled();
  await act(async () => acceptance.props.onChange({ target: { checked: true } }));
  expect(button('Next').props.disabled).toBe(false);
  const next = view.root
    .findAllByType('button')
    .find((row) => row.children.some((child) => child === 'Next'))!;
  await act(async () => next.props.onClick());
  expect(JSON.stringify(view.toJSON())).toContain('Step 4:');
  expect(JSON.stringify(view.toJSON())).toContain('Carry forward');
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
  });
  await act(async () => view.unmount());
  view = await mount();
  expect(JSON.stringify(view.toJSON())).toContain('Step 4:');
  expect(JSON.stringify(view.toJSON())).toContain('Carry forward');
  expect(state.plan).toHaveBeenCalledTimes(2);
  const generate = view.root
    .findAllByType('button')
    .find((row) =>
      row.children.some((child) => typeof child === 'string' && child.includes('Generate')),
    )!;
  await act(async () => generate.props.onClick());
  expect(state.generate).toHaveBeenCalledWith(
    expect.objectContaining({
      curriculum_range: expect.objectContaining({
        sequence,
        accepted_plan: 'signed-plan',
        start_substrand_id: 31,
        end_substrand_id: 32,
      }),
    }),
  );
  await act(async () => view.unmount());
});
it('preserves sequence on planning failure and allows deliberate retry', async () => {
  await seed(3);
  state.plan.mockRejectedValueOnce(new Error('offline'));
  const view = await mount();
  const draft = () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.some((child) => child === 'Draft pacing'))!;
  await act(async () => draft().props.onClick());
  expect(JSON.stringify(view.toJSON())).toContain('Topic A');
  expect(view.root.findAllByProps({ role: 'alert' }).length).toBeGreaterThan(0);
  expect(draft().props.disabled).toBe(false);
  await act(async () => view.unmount());
});
it('requires building an empty sequence and fences repeated build submissions', async () => {
  await seed(3, { contentSequence: [] });
  let reject!: (reason: Error) => void;
  state.plan.mockImplementation(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const view = await mount();
  const build = () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.includes('Build sequence from range'))!;
  expect(build().props.disabled).toBe(false);
  expect(view.root.findAllByType('button').some((row) => row.children.includes('Next'))).toBe(
    false,
  );
  const action = build().props.onClick;
  await act(async () => {
    action();
    action();
  });
  expect(state.plan).toHaveBeenCalledTimes(1);
  expect(
    view.root.findAllByType('button').find((row) => row.children.includes('Building sequence…'))!
      .props.disabled,
  ).toBe(true);
  await act(async () => reject(new Error('offline')));
  expect(build().props.disabled).toBe(false);
  expect(view.root.findAllByProps({ role: 'alert' }).length).toBeGreaterThan(0);
  await act(async () => view.unmount());
});
it('disables building for an invalid range', async () => {
  const previousStrands = state.strands;
  state.strands = [];
  await seed(3, { contentSequence: [], startSubStrandId: '', endSubStrandId: '' });
  const view = await mount();
  const build = view.root
    .findAllByType('button')
    .find((row) => row.children.includes('Build sequence from range'))!;
  expect(build.props.disabled).toBe(true);
  expect(state.plan).not.toHaveBeenCalled();
  await act(async () => view.unmount());
  state.strands = previousStrands;
});
it('a restored Step 4 and saved checkbox cannot bypass a missing preview', async () => {
  await seed(4, {planAccepted: true, pacingPlan: null});
  const view = await mount();
  await act(async () => view.root.findAllByType('button').find(row => row.children.includes('Generate Draft Scheme'))!.props.onClick());
  expect(state.generate).not.toHaveBeenCalled();
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  await act(async () => view.unmount());
});
it('revalidates a saved preview and rejects its stale acceptance identity', async () => {
  const saved = {identity: 'old-preview', acceptance: 'old-signature', sequence: [], capacity: 20, planned_use: 0, flexible_slots: [], carry_forward: [], progression: [], assumptions: []};
  await seed(4, {planAccepted: true, pacingPlan: saved, planFingerprint: 'old-dependencies'});
  state.plan.mockResolvedValue({...saved, identity: 'new-preview', acceptance: 'new-signature'});
  const view = await mount();
  expect(state.plan).toHaveBeenCalled();
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  const acceptance = view.root.findAllByType('input').find(row => row.props.type === 'checkbox' && row.props['aria-describedby']?.includes('scheme-pacing-guidance'))!;
  expect(acceptance.props.checked).toBe(false);
  expect(state.generate).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});
it('a changed range requires rebuilding while preserving manual sequence edits', async () => {
  await seed(3);
  const view = await mount();
  const end = view.root.findAllByType('select').filter(row => row.props.value === '32').at(-1)!;
  await act(async () => end.props.onChange({target: {value: '31'}}));
  expect(view.root.findAllByType('button').some(row => row.children.includes('Build sequence from range'))).toBe(true);
  expect(JSON.stringify(view.toJSON())).toContain('Topic A');
  expect(state.plan).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});
it('persists edited wizard inputs and step through remount and browser return', async () => {
  await seed(2);
  let view = await mount();
  const next = view.root
    .findAllByType('button')
    .find((row) => row.children.some((child) => child === 'Next'))!;
  await act(async () => next.props.onClick());
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 260));
  });
  await act(async () => view.unmount());
  view = await mount();
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  expect(JSON.stringify(view.toJSON())).toContain('My recovered title');
  state.query = new URLSearchParams('cohort_subject=99&term=20');
  await act(async () => view.update(createElement(CreateSchemePage)));
  expect(JSON.stringify(view.toJSON())).not.toContain('My recovered title');
  state.query = new URLSearchParams('cohort_subject=10&term=20');
  await act(async () => view.update(createElement(CreateSchemePage)));
  expect(JSON.stringify(view.toJSON())).toContain('My recovered title');
  expect(JSON.stringify(view.toJSON())).toContain('Step 3:');
  await act(async () => view.unmount());
});
it('range reconciliation preserves additions and retained pacing; cancelled changes retain the draft', async () => {
  await seed(3, {
    contentSequence: [
      {
        entry_id: 'range-31',
        origin: 'RANGE',
        sub_strand_id: 31,
        estimated_lessons: 7,
        deferred: false,
        coverage_state: 'COVERAGE_UNKNOWN',
      },
      {
        entry_id: 'practice',
        origin: 'ADDITION',
        sub_strand_id: 31,
        estimated_lessons: 2,
        deferred: false,
        coverage_state: 'COVERAGE_UNKNOWN',
      },
    ],
  });
  state.plan.mockResolvedValue({
    sequence: [31, 32].map((id) => ({
      entry_id: `range-${id}`,
      origin: 'RANGE',
      sub_strand_id: id,
      estimated_lessons: 2,
      deferred: false,
      coverage_state: 'COVERAGE_UNKNOWN',
    })),
  });
  const view = await mount();
  const reconcile = () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.join('') === 'Reconcile changed range')!;
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await act(async () => reconcile().props.onClick());
  expect(view.root.findByType('ol').findAllByType('li')).toHaveLength(2);
  await act(async () => reconcile().props.onClick());
  expect(view.root.findByType('ol').findAllByType('li')).toHaveLength(3);
  expect(view.root.findAllByType('input').some((row) => row.props.value === 7)).toBe(true);
  await act(async () => view.unmount());
});
it('invalidates acceptance after a pacing edit and keeps the wizard on content planning', async () => {
  await seed(3);
  state.plan.mockResolvedValue({
    identity: 'plan',
    acceptance: 'signed',
    sequence: [{ entry_id: 'range-31', sub_strand_id: 31, estimated_lessons: 2, deferred: false }],
    capacity: 20,
    planned_use: 2,
    progression: [
      { entry_id: 'range-31', topic: 'Topic A', week_number: 1, lesson: 1, focus: 'Explore' },
    ],
    carry_forward: [],
    flexible_slots: [],
    assumptions: [],
  });
  const view = await mount();
  await act(async () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.some((child) => child === 'Draft pacing'))!
      .props.onClick(),
  );
  const acceptance = view.root
    .findAllByType('input')
    .find(
      (row) =>
        row.props.type === 'checkbox' &&
        row.parent?.children.some(
          (child) => typeof child === 'string' && child.includes('Accept this pacing'),
        ),
    )!;
  await act(async () => acceptance.props.onChange({ target: { checked: true } }));
  await act(async () =>
    view.root
      .findAllByType('input')
      .find((row) => row.props.type === 'number' && row.props.value === 2)!
      .props.onChange({ target: { value: '3' } }),
  );
  expect(view.root.findAllByProps({ 'aria-label': 'Reviewed pacing plan' })).toHaveLength(0);
  expect(view.root.findAllByType('button').some((row) => row.children.includes('Next'))).toBe(
    false,
  );
  expect(
    view.root.findAllByType('button').some((row) => row.children.includes('Draft pacing')),
  ).toBe(true);
  expect(state.generate).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});
