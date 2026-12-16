/* eslint-disable @typescript-eslint/no-explicit-any */
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { CBCEvidenceEntryPage } from './CBCEvidenceEntryPage';
import { CBCSessionLearnersPage } from './CBCSessionLearnersPage';
import { CBCSessionOutcomesPage } from './CBCSessionOutcomesPage';
const mocks = vi.hoisted(() => ({
  page: {} as any,
  parent: {} as any,
  query: new URLSearchParams('action=record-evidence'),
  context: {} as any,
  params: { sessionId: '80', learningOutcomeId: '4' },
}));
vi.mock('@/app/plugins/cbc/hooks/useCBC', () => ({
  useTeachingSession: () => ({ data: mocks.page.session }),
  useSessionLearners: () => ({ data: [{ id: 1, first_name: 'Ada', session_evidence_count: 2 }, { id: 2, first_name: 'Ben', session_evidence_count: 0 }] }),
  useOutcomeSessions: () => ({ data: [{ learning_outcome: 4 }] }),
}));
vi.mock('next/navigation', () => ({
  useParams: () => mocks.params,
  useSearchParams: () => mocks.query,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));
vi.mock('@/app/core/pageIdentity/PageTitleProvider', () => ({ useSemanticPageTitle: vi.fn() }));
vi.mock('@/app/core/components/assistant/useAssistantPageContext', () => ({
  useAssistantPageContext: (c: any) => {
    mocks.context = c;
  },
}));
vi.mock('@/app/plugins/cbc/hooks/useEvidenceEntry', () => ({ useEvidenceEntry: () => mocks.page }));
vi.mock('@/app/plugins/cbc/hooks/useSessionOutcomes', () => ({
  useSessionOutcomes: () => mocks.parent,
}));
vi.mock('@/app/plugins/cbc/components/CBCComponents', () => ({
  CBCNav: () => null,
  CBCBreadcrumb: () => null,
  CBCTeachingSessionNav: () => null,
  SessionStatusBadge: ({ status }: any) => <span>{status}</span>,
  CBCError: () => <p role="alert">Failed</p>,
  CBCLoading: () => <p>Loading</p>,
}));
vi.mock('@/app/plugins/cbc/components/evidence/EvidenceFollowUps', () => ({
  EvidenceFollowUps: () => null,
}));
vi.mock('@/app/plugins/cbc/components/evidence/BulkClassModal', () => ({
  BulkClassModal: () => <div data-modal="bulk" />,
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let view: ReactTestRenderer;
const text = () => JSON.stringify(view.toJSON());
afterEach(async () => {
  await act(async () => view?.unmount());
  mocks.params = { sessionId: '80', learningOutcomeId: '4' };
  mocks.query = new URLSearchParams('action=record-evidence');
});
function fixture(status: string) {
  const learner = {
    id: 1,
    first_name: 'Ada',
    last_name: 'One',
    admission_number: 'A1',
    attendance_status: 'PRESENT',
  };
  const session = {
    viewer_actions: { can_advance_teaching_record: true },
    id: 80,
    title: 'Actual lesson title',
    subject_name: 'Computing',
    cohort_name: 'Class 8',
    session_date: '2026-12-11',
    status,
    cohort_subject: 0,
  };
  const outcome = { id: 4, description: 'Create a physical network topology', code: 'NET' };
  mocks.page = {
    session,
    outcome,
    learners: [learner, { id: 2 }],
    eligibleLearners: [learner],
    eligibleWithEvidence: [learner],
    eligibleWithoutEvidence: [],
    ineligibleLearners: [{ id: 2, first_name: 'Absent', attendance_status: 'ABSENT' }],
    unmarkedLearners: [],
    sortedEligibleLearners: [learner],
    evidenceByStudent: new Map([
      [
        1,
        [
          {
            id: 2,
            narrative: 'Observed topology',
            evaluation_type: 'DESCRIPTIVE',
            observed_at: '2026-12-11',
            numeric_score: null,
          },
        ],
      ],
    ]),
    bulkSuccess: null,
    setShowBulk: vi.fn(),
    setBulkSuccess: vi.fn(),
    setAddingFor: vi.fn(),
  };
  const link = {
    id: 3,
    learning_outcome: 4,
    learning_outcome_description: outcome.description,
    learning_outcome_code: 'NET',
    evidence_count: 1,
    covered: true,
    notes: 'Existing notes',
  };
  mocks.parent = {
    session,
    links: [link],
    filteredLinks: [link],
    coveredCount: 1,
    progress: 100,
    withEvidenceCount: 1,
    editingNotes: null,
    filter: 'all',
  };
}
it('keeps completed observations collapsed with one outcome heading and attendance-aware counts despite stale recording intent', async () => {
  fixture('COMPLETED');
  mocks.page.showBulk = true;
  mocks.page.addingFor = 1;
  await act(async () => {
    view = create(<CBCEvidenceEntryPage />);
  });
  expect(view.root.findAllByType('h1')).toHaveLength(1);
  expect(view.root.findByType('h1').children.join('')).toBe('Create a physical network topology');
  expect(view.root.findByProps({ id: 'recorded-observation-rows' }).props.hidden).toBe(true);
  const disclosure = view.root.findByProps({ 'aria-controls': 'recorded-observation-rows', 'aria-expanded': false });
  await act(async () => disclosure.props.onClick());
  expect(view.root.findByProps({ id: 'recorded-observation-rows' }).props.hidden).toBe(false);
  expect(text()).toContain('Observed topology');
  await act(async () => view.root.findByProps({ 'aria-expanded': true }).props.onClick());
  expect(view.root.findByProps({ id: 'recorded-observation-rows' }).props.hidden).toBe(true);
  expect(text()).not.toContain(' ? ');
  expect(text()).toContain('1 observed');
  expect(text()).not.toContain('Record performance');
  expect(view.root.findAllByProps({ 'data-modal': 'bulk' })).toHaveLength(0);
  expect(mocks.context.visibleActions.some((a: any) => a.label === 'Record learner evidence')).toBe(
    false,
  );
  const back = view.root
    .findAllByType('a')
    .find((a) => a.props.href.startsWith('/cbc/teaching/sessions/80/outcomes'))!;
  expect(new URL(back.props.href, 'https://test').searchParams.get('returnTo')).toBe(
    '/sessions/80',
  );
});
it('retains open class and individual recording actions', async () => {
  fixture('IN_PROGRESS');
  await act(async () => {
    view = create(<CBCEvidenceEntryPage />);
  });
  expect(text()).toContain('Add another observation');
  const bulk = view.root
    .findAllByType('button')
    .find((b) => b.children.includes('Add another observation'));
  expect(bulk).toBeDefined();
  await act(async () => bulk!.props.onClick());
  expect(mocks.page.setShowBulk).toHaveBeenCalledWith(true);
  const individual = view.root
    .findAllByType('button')
    .filter((b) => b.children.includes('Add another observation'))
    .at(-1)!;
  await act(async () => individual.props.onClick());
  expect(mocks.page.setAddingFor).toHaveBeenCalledWith(1);
});
it('uses the lesson title and completed viewing links with readable notes and no write controls', async () => {
  fixture('COMPLETED');
  mocks.query = new URLSearchParams('returnTo=%2Fsessions%2F80');
  await act(async () => {
    view = create(<CBCSessionOutcomesPage />);
  });
  expect(view.root.findByType('h1').children.join('')).toBe('Actual lesson title');
  expect(text()).toContain('Existing notes');
  expect(text()).toContain('View evidence');
  expect(text()).not.toContain('Edit notes');
  expect(text()).not.toContain('Record performance');
  expect(
    view.root.findAllByType('button').some((b) => b.props['aria-label'] === 'Mark outcome taught'),
  ).toBe(false);
  const evidence = view.root.findAllByType('a').find((a) => a.props.href.includes('/4/evidence'))!;
  const url = new URL(evidence.props.href, 'https://test');
  expect(url.searchParams.has('action')).toBe(false);
  expect(url.searchParams.get('returnTo')).toContain('/outcomes?returnTo=');
  expect(mocks.context.nextSafeAction).toBeUndefined();
});

it('resets disclosure when outcome or session changes and preserves editor state on toggle', async () => {
  fixture('IN_PROGRESS');
  mocks.page.addingFor = 1;
  await act(async () => { view = create(<CBCEvidenceEntryPage />); });
  await act(async () => view.root.findByProps({ 'aria-expanded': false }).props.onClick());
  await act(async () => view.root.findByProps({ 'aria-expanded': true }).props.onClick());
  expect(mocks.page.setAddingFor).not.toHaveBeenCalled();
  for (const params of [{ sessionId: '80', learningOutcomeId: '5' }, { sessionId: '81', learningOutcomeId: '5' }, { sessionId: '80', learningOutcomeId: '4' }]) {
    mocks.params = params;
    await act(async () => view.update(<CBCEvidenceEntryPage />));
    expect(view.root.findByProps({ id: 'recorded-observation-rows' }).props.hidden).toBe(true);
    await act(async () => view.root.findByProps({ 'aria-expanded': false }).props.onClick());
  }
});

it('renders one compact learner summary with unchanged independent counts and actual title', async () => {
  fixture('COMPLETED');
  await act(async () => { view = create(<CBCSessionLearnersPage />); });
  expect(view.root.findByType('h1').children.join('')).toBe('Actual lesson title');
  const summary = view.root.findAllByType('p').filter(p => p.children.join('').includes('performance records'));
  expect(summary).toHaveLength(1);
  expect(summary[0].children.join('')).toBe('2 participating learners \u00b7 1 observed \u00b7 2 performance records');
  expect(text()).not.toContain('Total participating learners');
  expect(text()).not.toContain(' ? ');
  expect(text()).toContain('View performance');
  expect(view.root.findAllByType('span').filter(s => s.children.includes('COMPLETED'))).toHaveLength(1);
});
it('keeps actionable evidence failures visible while collapsed', async () => {
  fixture('COMPLETED');
  mocks.page.evidenceError = 'Request failed';
  await act(async () => { view = create(<CBCEvidenceEntryPage />); });
  expect(view.root.findByProps({ role: 'alert' })).toBeDefined();
  expect(view.root.findByProps({ 'aria-expanded': false }).type).toBeDefined();
  expect(text()).not.toContain('participating learners observed');
});

it('contains all secondary content inside the same hidden body and preserves pending drafts', async () => {
  fixture('IN_PROGRESS');
  mocks.page.hasPendingEvidence = true;
  mocks.page.narrative = 'Protected draft';
  mocks.page.addingFor = 1;
  mocks.page.evalType = 'DESCRIPTIVE';
  await act(async () => { view = create(<CBCEvidenceEntryPage />); });
  const body = () => view.root.findByProps({ id: 'recorded-observation-rows' });
  expect(body().props.hidden).toBe(true);
  expect(body().findAllByType('summary').some(n => n.children.includes('Nonparticipating learners'))).toBe(true);
  await act(async () => view.root.findByProps({ 'aria-expanded': false }).props.onClick());
  expect(body().props.hidden).toBe(false);
  expect(text()).toContain('Protected draft');
  expect(text()).toContain('Resolve pending entry');
  await act(async () => view.root.findByProps({ 'aria-expanded': true }).props.onClick());
  expect(body().props.hidden).toBe(true);
  expect(mocks.page.setAddingFor).not.toHaveBeenCalled();
  expect(mocks.page.narrative).toBe('Protected draft');
});
it('shows evidence load failures in the compact preview instead of an empty count', async () => {
  fixture('COMPLETED'); mocks.page.evidenceError = 'Unavailable';
  await act(async () => { view = create(<CBCEvidenceEntryPage />); });
  expect(text()).toContain('Unable to load observations');
  await act(async () => view.root.findByProps({ 'aria-expanded': false }).props.onClick());
  expect(view.root.findAllByProps({ role: 'alert' })).toHaveLength(1);
});
