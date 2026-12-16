import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  TeachingAcademicContext,
  TeachingTodayContext,
} from '@/app/core/hooks/useTeachingToday';
import TeachingTodayPage from '@/app/(dashboard)/dashboard/instructor/page';
import type { Session } from '@/app/core/types/session';
import { PageTitleProvider } from '@/app/core/pageIdentity/PageTitleProvider';
vi.mock('next/link', () => ({ default: 'a' }));
import { act, create } from 'react-test-renderer';
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.mock('@/app/core/hooks/useInstructorAttendanceRisk', () => ({
  useInstructorAttendanceRisk: () => ({
    items: [],
    uniqueLearnerCount: 0,
    loading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

const mocks = vi.hoisted(() => ({
  generation: 1,
  teachingToday: {
    context: null as TeachingTodayContext | null,
    loading: false,
    error: null as string | null,
    lastRefresh: new Date('2026-08-03T08:00:00Z'),
    refresh: vi.fn(),
  },
  instructorAccess: {
    isTeachingActor: true,
    isSelfManagedTeachingAdmin: false,
    isLoading: false,
  },
  router: {
    push: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
  usePathname: () => '/dashboard/instructor',
}));

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 11, first_name: 'Teacher', is_superadmin: false },
    activeRole: 'INSTRUCTOR',
    activeOrg: { id: 1 },
    workspaceGeneration: mocks.generation,
    activeOperatingContext: 'MY_TEACHING',
    capabilities: {
      can_teach: true,
    },
  }),
}));

vi.mock('@/app/core/hooks/useInstructorCohortAccess', () => ({
  useInstructorCohortAccess: () => mocks.instructorAccess,
}));

vi.mock('@/app/core/hooks/useAcademic', () => ({
  useAcademicLifecycleContext: () => ({ data: null }),
}));

vi.mock('@/app/core/hooks/useTeachingToday', () => ({
  useTeachingToday: () => ({
    context: mocks.teachingToday.context,
    loading: mocks.teachingToday.loading,
    error: mocks.teachingToday.error,
    lastRefresh: mocks.teachingToday.lastRefresh,
    refresh: mocks.teachingToday.refresh,
  }),
}));

vi.mock('@/app/core/components/assistant/useAssistantPageContext', () => ({
  useAssistantPageContext: vi.fn(),
}));

function context(overrides: Partial<TeachingTodayContext> = {}): TeachingTodayContext {
  return {
    todayKey: '2026-08-03',
    academicContexts: [],
    academicContextState: 'NO_APPLICABLE_TERM',
    currentTerm: null,
    currentWeek: null,
    setupStatus: null,
    calendarEventsToday: [],
    calendarAffectsLearning: false,
    todayMode: null,
    actionEligibility: {
      createNewWorkAllowed: true,
      createNewWorkReason: null,
      initiatePreparedWorkAllowed: true,
      initiatePreparedWorkReason: null,
      reconcileExistingWorkAllowed: true,
      reconcileExistingWorkReason: null,
      readHistoricalWorkAllowed: true,
    },
    normalTeachingExpected: true,
    learningDayState: 'NORMAL_TEACHING_DAY',
    sessions: {
      overdueOpen: [],
      active: [],
      ready: [],
      overdueScheduled: [],
      upcoming: [],
      completed: [],
      locked: [],
    },
    timeline: [],
    incomplete: [],
    assignmentWork: [],
    nextAction: null,
    afterTeaching: {
      pendingAssessmentReviewCount: 0,
      pendingAssessments: [],
      assignmentWork: [],
    },
    teachingLoad: [],
    historicalAssignmentsAvailable: false,
    historicalAssignmentCount: 0,
    ...overrides,
  };
}

function academicContext(
  overrides: Partial<TeachingAcademicContext> = {},
): TeachingAcademicContext {
  return {
    key: '1:10:100',
    curriculumId: 1,
    curriculumName: 'CBC',
    academicYearId: 10,
    academicYearName: '2026',
    termId: 100,
    termName: 'Term 3',
    termStartDate: '2026-09-01',
    termEndDate: '2026-12-10',
    currentWeek: 13,
    termStatus: 'OPEN',
    isFrozen: false,
    isCalendarSetupComplete: true,
    todayMode: {
      mode: 'TEACHING',
      event: null,
      message: 'Normal teaching is active today.',
      teaching_paused: false,
      allows_cleanup: true,
      allows_new_teaching: true,
      resumes_on: null,
    },
    teacherAssignmentCount: 0,
    hasTeacherAssignments: false,
    ...overrides,
  };
}

function renderPage() {
  return renderToStaticMarkup(<TeachingTodayPage />);
}

describe('TeachingTodayPage request state rendering', () => {
  beforeEach(() => {
    mocks.teachingToday.context = context();
    mocks.teachingToday.loading = false;
    mocks.teachingToday.error = null;
    mocks.teachingToday.refresh.mockReset();
    mocks.instructorAccess.isTeachingActor = true;
    mocks.instructorAccess.isSelfManagedTeachingAdmin = false;
    mocks.instructorAccess.isLoading = false;
  });

  it('renders loading without error or successful-empty messaging', () => {
    mocks.teachingToday.loading = true;

    const html = renderPage();

    expect(html).toContain('Opening Teaching Today');
    expect(html).not.toContain('Some Teaching Today information could not be refreshed.');
    expect(html).not.toContain('No teaching work needs attention today.');
  });

  it('keeps request errors separate from successful empty states', () => {
    mocks.teachingToday.error = 'Network unavailable';

    const html = renderPage();

    expect(html).toContain('Some Teaching Today information could not be refreshed.');
    expect(html).toContain('Network unavailable');
    expect(html).toContain('Retry');
    expect(html).not.toContain('No teaching work needs attention today.');
  });

  it('renders quiet success only for successful empty Teaching Today data', () => {
    const html = renderPage();

    expect(html).toContain('No lessons scheduled today.');
    expect(html).not.toContain('Some Teaching Today information could not be refreshed.');
  });

  it('distinguishes an active school term with no teacher assignment', () => {
    mocks.teachingToday.context = context({
      academicContextState: 'APPLICABLE_TERM_WITHOUT_ASSIGNMENT',
      academicContexts: [academicContext()],
      currentTerm: {
        id: 100,
        name: 'Term 3',
        start_date: '2026-09-01',
        end_date: '2026-12-10',
      },
      learningDayState: 'NO_ASSIGNMENT_FOR_ACTIVE_TERM',
      normalTeachingExpected: false,
      actionEligibility: {
        createNewWorkAllowed: false,
        createNewWorkReason:
          'A school term is active, but you have no teaching assignment in that context.',
        initiatePreparedWorkAllowed: false,
        initiatePreparedWorkReason:
          'A school term is active, but you have no teaching assignment in that context.',
        reconcileExistingWorkAllowed: true,
        reconcileExistingWorkReason: null,
        readHistoricalWorkAllowed: true,
      },
    });

    const html = renderPage();

    expect(html).toContain('Term 3');
    expect(html).toContain('The school term is active, but no classes are assigned to you');
    expect(html).not.toContain('No active term is mapped for today');
  });

  it('keeps historical assignments visible without replacing the current year label', () => {
    mocks.teachingToday.context = context({
      academicContextState: 'SINGLE_APPLICABLE_CONTEXT',
      academicContexts: [
        academicContext({ teacherAssignmentCount: 1, hasTeacherAssignments: true }),
      ],
      currentTerm: {
        id: 100,
        name: 'Term 3',
        start_date: '2026-09-01',
        end_date: '2026-12-10',
      },
      historicalAssignmentsAvailable: true,
      historicalAssignmentCount: 2,
    });

    const html = renderPage();

    expect(html).toContain('2026');
    expect(html).toContain('Historical assignments available');
    expect(html).not.toContain('No active term');
  });

  it('presents multiple curriculum contexts explicitly', () => {
    mocks.teachingToday.context = context({
      academicContextState: 'MULTIPLE_APPLICABLE_CONTEXTS',
      academicContexts: [
        academicContext({ teacherAssignmentCount: 1, hasTeacherAssignments: true }),
        academicContext({
          key: '2:11:101',
          curriculumId: 2,
          curriculumName: 'Cambridge',
          academicYearId: 11,
          academicYearName: '2026/27',
          termId: 101,
          termName: 'Michaelmas',
          teacherAssignmentCount: 1,
          hasTeacherAssignments: true,
        }),
      ],
      currentTerm: null,
      learningDayState: 'MULTIPLE_CONTEXTS',
      normalTeachingExpected: false,
    });

    const html = renderPage();

    expect(html).toContain('CBC: 2026 - Term 3');
    expect(html).toContain('Cambridge: 2026/27 - Michaelmas');
    expect(html).toContain('More than one teaching context applies today');
    expect(html).not.toContain('No active term');
  });
});

describe('actual instructor route section integration', () => {
  it('renders and navigates all four sections with one active panel', async () => {
    mocks.teachingToday.context = context();
    mocks.teachingToday.loading = false;
    mocks.teachingToday.error = null;
    let renderer!: ReturnType<typeof create>;
    await act(async () => {
      renderer = create(<TeachingTodayPage />);
    });
    const tabs = renderer.root.findAllByProps({ role: 'tab' });
    expect(tabs).toHaveLength(4);
    for (let i = 0; i < tabs.length; i++) {
      await act(async () => tabs[i].props.onClick());
      expect(renderer.root.findAllByProps({ role: 'tabpanel' })).toHaveLength(1);
      expect(
        renderer.root.findAllByProps({ role: 'tab' }).filter((tab) => tab.props['aria-selected']),
      ).toHaveLength(1);
      expect(tabs[i].props['aria-selected']).toBe(true);
    }
    await act(async () => renderer.unmount());
  });
});

it('actual route keeps recommended session in preview and excludes represented follow-up; sets canonical title', async () => {
  Object.assign(globalThis, { document: { title: '' } });
  const sessions = Array.from(
    { length: 6 },
    (_, i) =>
      ({
        id: i + 1,
        start_time: '09:0' + i,
        status: 'SCHEDULED',
        schedule_state: 'SCHEDULED_OVERDUE',
        subject_name: 'Science',
        cohort_name: 'A',
        title: 'Lesson ' + (i + 1),
      }) as Session,
  );
  const recommended = sessions[5];
  mocks.teachingToday.context = context({
    timeline: sessions,
    nextAction: {
      key: 'recommended',
      title: 'Next',
      description: '',
      primaryLabel: 'Open lesson',
      primaryHref: '/sessions/6',
      tone: 'warning',
      session: recommended,
    },
    incomplete: [
      {
        id: 'same',
        group: 'STILL_OPEN',
        session: recommended,
        title: 'Duplicate',
        detail: '',
        missing: [],
        actionLabel: 'Open lesson',
        actionHref: '/sessions/6',
        severity: 'warning',
      },
    ],
  });
  mocks.teachingToday.loading = false;
  mocks.teachingToday.error = null;
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(
      <PageTitleProvider>
        <TeachingTodayPage />
      </PageTitleProvider>,
    );
  });
  const links = renderer.root
    .findAllByType('a')
    .filter((link) => /^\/sessions\/\d/.test(link.props.href));
  expect(links).toHaveLength(4);
  expect(links.filter((link) => link.props.href === '/sessions/6')).toHaveLength(1);
  expect(renderer.root.findAllByType('details')).toHaveLength(0);
  expect(JSON.stringify(renderer.toJSON())).toContain('Start time has passed');
  expect(document.title).toContain('Teaching Today');
  expect(JSON.stringify(renderer.toJSON())).not.toContain('ready to start');
  await act(async () => renderer.unmount());
});

it('resets section on workspace generation change through the route', async () => {
  mocks.teachingToday.context = context();
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<TeachingTodayPage />);
  });
  await act(async () => renderer.root.findAllByProps({ role: 'tab' })[2].props.onClick());
  mocks.generation++;
  await act(async () => renderer.update(<TeachingTodayPage />));
  expect(renderer.root.findAllByProps({ role: 'tab' })[0].props['aria-selected']).toBe(true);
  await act(async () => renderer.unmount());
});
it.each(['MIDTERM_BREAK', 'MIDTERM_EXAM'] as const)(
  'preserves %s title and mode through the route',
  async (mode) => {
    mocks.teachingToday.context = context({ todayMode: { ...academicContext().todayMode, mode } });
    Object.assign(globalThis, { document: { title: '' } });
    let renderer!: ReturnType<typeof create>;
    await act(async () => {
      renderer = create(
        <PageTitleProvider>
          <TeachingTodayPage />
        </PageTitleProvider>,
      );
    });
    expect(document.title).toContain(mode === 'MIDTERM_BREAK' ? 'Midterm Break' : 'Midterm Exams');
    expect(renderer.root.findAllByProps({ role: 'tab' })).toHaveLength(0);
    await act(async () => renderer.unmount());
  },
);
it('preserves setup-blocked state through the route', () => {
  mocks.teachingToday.context = context({ learningDayState: 'SETUP_BLOCKED' });
  const html = renderPage();
  expect(html).not.toContain('role="tablist"');
  expect(html).toContain('Setup');
});
