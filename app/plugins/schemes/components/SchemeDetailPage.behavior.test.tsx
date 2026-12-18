import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, expect, it, vi } from 'vitest';
import { SchemeCard } from './SchemeCard';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { SchemeDetailPage } from './SchemeDetailPage';
import type { SchemeGenerationJob } from '@/app/core/types/schemes';
const state = vi.hoisted(() => ({
  query: new URLSearchParams('application=22&week=7'),
  push: vi.fn(),
  toast: vi.fn(),
  recover: vi.fn(),
  pending: false,
  sharing: vi.fn(),
  detailContext: vi.fn(),
  download: vi.fn(),
  lifecycle: vi.fn(),
  apply: vi.fn(),
  targets: [] as Array<Record<string, unknown>>,
  updateEntry: vi.fn(),
  updateWeek: vi.fn(),
  refetch: vi.fn(),
  teaching: {
    job: null as SchemeGenerationJob | null,
    error: null as string | null,
    generate: vi.fn(),
    submitting: false,
    hasPendingOperation: false,
    recover: vi.fn(),
  },
  id: '3',
  generation: 1,
  loading: false,
  scheme: {} as Record<string, unknown>,
  weeks: [
    { id: 7, week_number: 1, week_type: 'TEACHING', label: '', notes: '', affects_learning: true },
    { id: 8, week_number: 2, week_type: 'TEACHING' },
  ],
}));
vi.mock('@/app/components/ui/toast/useToast', () => ({ useToast: () => ({ showToast: state.toast }) }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: state.id }),
  usePathname: () => `/schemes/${state.id}`,
  useSearchParams: () => state.query,
  useRouter: () => ({ push: state.push }),
}));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 }, activeOrg: { id: 1 }, workspaceGeneration: state.generation }),
}));
import { PageTitleProvider } from '@/app/core/pageIdentity/PageTitleProvider';
vi.mock('@/app/core/components/assistant/useAssistantPageContext', () => ({
  useAssistantPageContext: vi.fn(),
}));
vi.mock('@/app/core/drafts/classroomDraft', () => ({
  useClassroomDraft: () => ({
    storageState: 'ready',
    payload: { rows: {} },
    updatePayload: vi.fn(),
  }),
}));
vi.mock('@/app/core/hooks/useSchemes', () => ({
  useSchemeDetail: (...args: unknown[]) => { state.detailContext(...args); return ({
    downloadSchemeDocx: state.download,
    loading: state.loading,
    scheme: state.scheme,
    weeks: state.weeks,
    refetch: state.refetch,
    updateEntry: state.updateEntry,
    updateWeek: state.updateWeek,
  }); },
  useSchemeLifecycle: () => ({ hasPendingOperation: state.pending, submit: state.lifecycle, resolvePendingOperation: state.recover }),
  useSchemeSharing: (...args: unknown[]) => { state.sharing(...args); return { targets: {data: state.targets}, apply: state.apply }; },
  useSchemeTeachingDetails: () => state.teaching,
}));
vi.mock('@/app/components/ui/Modal', () => ({ default: () => null }));
vi.mock('@/app/components/ui/ActionMenu', () => ({
  ActionMenu: ({ items }: { items: Array<{ label: string; onSelect?: () => void }> }) =>
    createElement(
      'div',
      {},
      items.map((item) =>
        createElement('button', { key: item.label, onClick: item.onSelect }, item.label),
      ),
    ),
}));
vi.mock('./SchemeReviewPanel', () => ({
  SchemeReviewPanel: ({ mode }: { mode: string }) => createElement('aside', {}, mode),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => {
  vi.stubGlobal('document', {
    documentElement: { style: { setProperty: vi.fn(), removeProperty: vi.fn() } },
  });
  state.pending = false;
  state.toast.mockClear();
  state.recover.mockReset();
  state.sharing.mockClear();
  state.lifecycle.mockReset();
  state.apply.mockReset();
  state.targets = [];
  state.id = '3';
  state.generation = 1;
  state.loading = false;
  state.query = new URLSearchParams('application=22&week=7');
  state.push.mockClear();
  state.refetch.mockClear();
  state.updateEntry.mockReset();
  state.updateWeek.mockReset();
  state.teaching.job = null;
  state.teaching.error = null;
  state.teaching.hasPendingOperation = false;
  state.teaching.recover.mockClear();
  state.teaching.generate.mockClear();
  vi.stubGlobal('window', { confirm: vi.fn(() => true) });
  state.scheme = {
    id: 3,
    title: 'Full saved scheme title for a very long curriculum topic',
    status_display: 'Generated',
    can_edit: true, can_assign: true, can_prepare: true,
    applications: [
      { id: 22, cohort_subject: 99, cohort_name: 'Class A', status: 'ACTIVE' },
      { id: 23, cohort_subject: 100, cohort_name: 'Class B', status: 'ACTIVE' },
    ],
    calendar_weeks: [{ id: 7, is_current: true, can_prepare: true }],
    entries: [
      {
        id: 12,
        scheme: 3,
        week: 7,
        lesson: 1,
        sub_strand: 'Fractions',
        learning_experiences: '',
        key_inquiry_questions: '',
        learning_resources: '',
        assessment_methods: '',
        reflection: '',
        preparation: { state: 'available', lesson_plan: null },
      },
      { id: 13, week: 8, lesson: 1, sub_strand: 'Next week only' },
    ],
  };
});
it('renders the full title, selected week, one canonical action and no initial review surface', async () => {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  expect(view.root.findAllByType('h1')).toHaveLength(1);
  expect(view.root.findByType('h1').children).toEqual([state.scheme.title]);
  expect(view.root.findAllByType('aside')).toHaveLength(0);
  expect(view.root.findAllByType('textarea')).toHaveLength(0);
  expect(
    view.root.findAllByType('button').find((b) => b.props['aria-controls'] === 'entry-12')!.props[
      'aria-expanded'
    ],
  ).toBe(false);
  expect(
    view.root.findAllByType('a').filter((a) => a.children.join('') === 'Prepare lesson'),
  ).toHaveLength(1);
  expect(JSON.stringify(view.toJSON())).not.toContain('Next week only');
  const previous = view.root
    .findAllByType('button')
    .find((b) => b.props['aria-label'] === 'Previous')!;
  expect(previous.props.disabled).toBe(true);
  const next = view.root.findAllByType('button').find((b) => b.props['aria-label'] === 'Next')!;
  await act(async () => next.props.onClick());
  expect(state.push.mock.calls[0][0]).toBe('/schemes/3?application=22&week=8');
  const history = view.root
    .findAllByType('button')
    .find((b) => b.children.join('') === 'Version history')!;
  await act(async () => history.props.onClick());
  expect(view.root.findByType('aside').children).toEqual(['history']);
  await act(async () => view.unmount());
});
it('restores a requested entry and retains dirty fields after collapse', async () => {
  state.query.set('entry', '12');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const disclosure = () =>
    view.root.findAllByType('button').find((b) => b.props['aria-controls'] === 'entry-12')!;
  expect(disclosure().props['aria-expanded']).toBe(true);
  expect(view.root.findAllByType('textarea')).toHaveLength(0);
  await act(async () =>
    view.root
      .findAllByType('button')
      .find((b) => b.children.join('') === 'Edit lesson fields')!
      .props.onClick(),
  );
  const field = view.root.findAllByType('textarea')[0];
  await act(async () => field.props.onChange({ target: { value: 'Retain my draft' } }));
  await act(async () => disclosure().props.onClick());
  expect(disclosure().props['aria-expanded']).toBe(false);
  expect(
    disclosure()
      .findAllByType('span')
      .some((row) => row.children.join('') === 'Unsaved changes'),
  ).toBe(true);
  await act(async () => disclosure().props.onClick());
  expect(view.root.findAllByType('textarea')[0].props.value).toBe('Retain my draft');
  await act(async () => view.unmount());
});

it('switches the selected application while preserving week and return context', async () => {
  state.query.set('returnTo', '/schemes');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const select = view.root.findAllByType('select').find((row) => row.props.value === '22')!;
  await act(async () => select.props.onChange({ target: { value: '23' } }));
  expect(state.push.mock.calls[0][0]).toBe('/schemes/3?application=23&week=7&returnTo=%2Fschemes');
  state.query = new URLSearchParams('application=23&week=8');
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(
    view.root.findAllByType('button').find((row) => row.props['aria-label'] === 'Next')!.props
      .disabled,
  ).toBe(true);
  expect(JSON.stringify(view.toJSON())).toContain('Week 2 lessons');
  await act(async () => view.unmount());
});
it('keeps historical content read only and excludes inapplicable additional entries', async () => {
  state.scheme.is_historical = true;
  state.query.set('entry', '12');
  (state.scheme.entries as object[]).push({
    id: 90,
    week: 7,
    applicable_for_preparation: false,
    sub_strand: 'Other class additional entry',
  });
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  expect(JSON.stringify(view.toJSON())).not.toContain('Other class additional entry');
  expect(view.root.findAllByType('textarea').every((row) => row.props.disabled)).toBe(true);
  expect(
    view.root.findAllByType('button').some((row) => row.children.join('') === 'Save draft fields'),
  ).toBe(false);
  expect(
    view.root
      .findAllByType('button')
      .some((row) => row.children.join('').includes('Revise content')),
  ).toBe(false);
  await act(async () => view.unmount());
});

it('submits selected-week and entry enrichment with explicit application and shows progress', async () => {
  state.scheme.revision = 4;
  (state.scheme.entries as Array<Record<string, unknown>>)[0].can_enrich_teaching_details = true;
  state.query.set('entry', '12');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const button = (text: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === text)!;
  await act(async () => button('Generate missing teaching details').props.onClick());
  expect(state.teaching.generate).toHaveBeenCalledWith({ week_id: 7, application_id: 22 }, 4);
  await act(async () => button('Generate missing details').props.onClick());
  expect(state.teaching.generate).toHaveBeenCalledWith({ entry_id: 12, application_id: 22 }, 4);
  expect(window.confirm).toHaveBeenCalledTimes(1);
  state.teaching.job = {
    job_id: 'job',
    status: 'PROCESSING',
    label: 'Generating teaching details',
    progress_percent: 45,
    result_payload: {},
    error_payload: {},
  } as unknown as SchemeGenerationJob;
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(JSON.stringify(view.toJSON())).toContain('45%');
  expect(button('Generate missing teaching details').props.disabled).toBe(true);
  state.teaching.job = {
    ...state.teaching.job,
    status: 'COMPLETED',
    stage: 'partial',
    label: 'Teaching details partial',
    result_payload: { teaching_detail_status: 'partial', detail: 'Retry missing details.' },
  };
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(state.refetch).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(view.toJSON())).toContain('Retry missing details.');
  expect(button('Retry missing teaching details').props.disabled).toBe(false);
  await act(async () => view.unmount());
});

it('saves four editable teaching fields and cancels a later draft without changing reflection', async () => {
  state.query.set('entry', '12');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const button = (text: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === text)!;
  await act(async () => button('Edit lesson fields').props.onClick());
  expect(view.root.findAllByType('textarea')).toHaveLength(4);
  await act(async () =>
    view.root
      .findAllByType('textarea')[0]
      .props.onChange({ target: { value: 'Teacher activity' } }),
  );
  await act(async () => button('Save changes').props.onClick());
  expect(state.updateEntry).toHaveBeenCalledWith(
    12,
    expect.objectContaining({ learning_experiences: 'Teacher activity' }),
  );
  expect(state.updateEntry.mock.calls[0][1]).not.toHaveProperty('reflection');
  await act(async () => button('Cancel').props.onClick());
  expect(view.root.findAllByType('textarea')).toHaveLength(0);
  expect(JSON.stringify(view.toJSON())).not.toContain('Scheme details');
  await act(async () => view.unmount());
});

it('edits week notes without sending lesson teaching fields or calendar metadata', async () => {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  await act(async () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.some((text) => text === 'Edit week notes'))!
      .props.onClick(),
  );
  const textarea = view.root.findAllByType('textarea')[0];
  await act(async () => textarea.props.onChange({ target: { value: 'School event notes' } }));
  await act(async () =>
    view.root
      .findAllByType('button')
      .find((row) => row.children.some((text) => text === 'Save week'))!
      .props.onClick(),
  );
  expect(state.updateWeek).toHaveBeenCalledWith(7, { notes: 'School event notes' });
  expect(state.updateEntry).not.toHaveBeenCalled();
  await act(async () => view.unmount());
});

it('preserves dirty local fields while accepting generated values for untouched fields', async () => {
  state.query.set('entry', '12');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const button = (text: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === text)!;
  await act(async () => button('Edit lesson fields').props.onClick());
  await act(async () =>
    view.root
      .findAllByType('textarea')[0]
      .props.onChange({ target: { value: 'Unsaved teacher activity' } }),
  );
  const entry = (state.scheme.entries as Array<Record<string, unknown>>)[0];
  entry.learning_experiences = 'Generated activity';
  entry.key_inquiry_questions = 'Generated inquiry';
  entry.learning_resources = 'Generated resources';
  entry.assessment_methods = 'Generated assessment';
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(view.root.findAllByType('textarea').map((field) => field.props.value)).toEqual([
    'Unsaved teacher activity',
    'Generated inquiry',
    'Generated resources',
    'Generated assessment',
  ]);
  await act(async () => button('Save changes').props.onClick());
  expect(state.updateEntry).toHaveBeenCalledWith(12, {
    learning_experiences: 'Unsaved teacher activity',
  });
  await act(async () => view.unmount());
});

it('shows safe failure and uncertain-command recovery before allowing a new retry', async () => {
  state.teaching.error = 'The request could not be confirmed. Recover it before starting another.';
  state.teaching.hasPendingOperation = true;
  state.teaching.job = {
    job_id: 'failed-job',
    status: 'FAILED',
    stage: 'failed',
    label: 'Teaching details failed',
    result_payload: {},
    error_payload: { detail: 'The scheme changed. Refresh and retry missing details.' },
  } as unknown as SchemeGenerationJob;
  (state.scheme.entries as Array<Record<string, unknown>>)[0].can_enrich_teaching_details = true;
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const button = (text: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === text)!;
  expect(JSON.stringify(view.toJSON())).toContain(
    'The scheme changed. Refresh and retry missing details.',
  );
  expect(button('Retry missing teaching details').props.disabled).toBe(true);
  await act(async () => button('Recover teaching detail request').props.onClick());
  expect(state.teaching.recover).toHaveBeenCalledTimes(1);
  state.teaching.hasPendingOperation = false;
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(button('Retry missing teaching details').props.disabled).toBe(false);
  await act(async () => view.unmount());
});

it('groups duplicate skips by entry and reason and preserves distinct reasons', async () => {
  state.teaching.job = {
    job_id: 'j',
    status: 'COMPLETED',
    label: 'Complete',
    result_payload: {
      detail: 'Entries with delivery records remain unchanged.',
      skipped: [
        { entry_id: 12, reason: 'Entries with delivery records remain unchanged.' },
        { entry_id: 12, reason: 'Entries with delivery records remain unchanged.' },
        { entry_id: 12, reason: 'Already filled.' },
      ],
    },
    error_payload: {},
  } as unknown as SchemeGenerationJob;
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const notice = view.root.findByProps({ 'aria-label': 'Unchanged lessons' });
  expect(notice.findAllByType('li')).toHaveLength(2);
  expect(JSON.stringify(view.toJSON())).not.toContain(
    'Entries with delivery records remain unchanged.',
  );
  expect(JSON.stringify(view.toJSON())).toContain('Already filled.');
  await act(async () => view.unmount());
});
it.each(['', '  \n ', 'Recorded for selected class'])(
  'shows only nonblank selected reflection: %s',
  async (reflection) => {
    state.query.set('entry', '12');
    (state.scheme.entries as Array<Record<string, unknown>>)[0].reflection = reflection;
    let view!: ReactTestRenderer;
    await act(async () => {
      view = create(createElement(SchemeDetailPage));
    });
    expect(view.root.findAllByProps({ 'aria-label': 'Lesson reflection' })).toHaveLength(
      reflection.trim() ? 1 : 0,
    );
    expect(JSON.stringify(view.toJSON()).split('Lesson reflections appear here').length - 1).toBe(
      1,
    );
    if (reflection.trim()) expect(JSON.stringify(view.toJSON())).toContain(reflection);
    await act(async () => view.unmount());
  },
);
it('keeps the actual title through job states, failed reads and query changes, and fences identity changes', async () => {
  let view!: ReactTestRenderer;
  const render = () => createElement(PageTitleProvider, null, createElement(SchemeDetailPage));
  await act(async () => {
    view = create(render());
  });
  const title = state.scheme.title + ' | Scholaroscope';
  for (const status of ['QUEUED', 'PROCESSING', 'FAILED', 'COMPLETED']) {
    state.teaching.job = {
      job_id: status,
      status,
      label: status,
      result_payload: {},
      error_payload: {},
    } as unknown as SchemeGenerationJob;
    state.loading = true;
    await act(async () => view.update(render()));
    expect(document.title).toBe(title);
  }
  state.teaching.hasPendingOperation = true;
  await act(async () => view.update(render()));
  expect(document.title).toBe(title);
  state.teaching.hasPendingOperation = false;
  state.scheme = null as unknown as typeof state.scheme;
  state.loading = false;
  state.query = new URLSearchParams('application=23&week=8');
  await act(async () => view.update(render()));
  expect(document.title).toBe(title);
  state.generation++;
  await act(async () => view.update(render()));
  expect(document.title).toBe('Scheme of Work | Scholaroscope');
  state.id = '4';
  await act(async () => view.update(render()));
  expect(document.title).toBe('Scheme of Work | Scholaroscope');
  await act(async () => view.update(createElement(PageTitleProvider, null, createElement('div'))));
  expect(document.title).not.toBe(title);
  await act(async () => view.unmount());
});
it('current-week navigation preserves the selected application', async () => {
  state.query.set('week', '8');
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  expect(
    view.root.findAllByType('button').find((b) => b.props['aria-label'] === 'Next')!.props.disabled,
  ).toBe(true);
  const button = view.root
    .findAllByType('button')
    .find((b) => b.children.includes('Go to current week'))!;
  await act(async () => button.props.onClick());
  expect(state.push).toHaveBeenCalledWith('/schemes/3?application=22&week=7', { scroll: false });
  await act(async () => view.unmount());
});
it.each(['', 'Teacher reflection'])(
  'places one footer after stacked content and reflection: %s',
  async (reflection) => {
    state.query.set('entry', '12');
    (state.scheme.entries as Array<Record<string, unknown>>)[0].reflection = reflection;
    let view!: ReactTestRenderer;
    await act(async () => {
      view = create(createElement(SchemeDetailPage));
    });
    const button = (text: string) =>
      view.root.findAllByType('button').find((b) => b.children.join('') === text)!;
    await act(async () => button('Edit lesson fields').props.onClick());
    const footer = view.root.findByProps({ 'aria-label': 'Lesson editor actions' });
    expect(footer.type).toBe('footer');
    expect(footer.parent!.children.at(-1)).toBe(footer);
    expect(footer.findAllByType('button').map((b) => b.children.join(''))).toEqual([
      'Save changes',
      'Cancel',
    ]);
    expect(button('Save changes').props.disabled).toBe(true);
    expect(button('Close editor')).toBeUndefined();
    expect(button('Edit lesson fields')).toBeUndefined();
    const content = footer.parent!.children.at(-2) as typeof footer;
    expect(content.findAllByType('textarea')).toHaveLength(4);
    expect(content.findAllByProps({ 'aria-label': 'Lesson reflection' })).toHaveLength(
      reflection ? 1 : 0,
    );
    await act(async () =>
      view.root
        .findAllByType('textarea')[0]
        .props.onChange({ target: { value: 'Draft activity' } }),
    );
    expect(button('Save changes').props.disabled).toBe(false);
    await act(async () => button('Cancel').props.onClick());
    expect(state.updateEntry).not.toHaveBeenCalled();
    expect(view.root.findAllByType('footer')).toHaveLength(0);
    await act(async () => button('Edit lesson fields').props.onClick());
    expect(view.root.findAllByType('textarea')[0].props.value).toBe('');
    await act(async () => view.unmount());
  },
);
it('keeps the bottom save action pending and preserves the draft after a rejected save', async () => {
  state.query.set('entry', '12');
  let reject!: (error: Error) => void;
  state.updateEntry.mockReturnValue(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(createElement(SchemeDetailPage));
  });
  const button = (label: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === label)!;
  await act(async () => button('Edit lesson fields').props.onClick());
  await act(async () =>
    view.root
      .findAllByType('textarea')[0]
      .props.onChange({ target: { value: 'Keep after conflict' } }),
  );
  let saving!: Promise<void>;
  await act(async () => {
    saving = button('Save changes').props.onClick();
  });
  const footer = view.root.findByProps({ 'aria-label': 'Lesson editor actions' });
  expect(footer.findAllByType('button')[0].children).toEqual(['Saving...']);
  expect(footer.findAllByType('button')[0].props.disabled).toBe(true);
  await act(async () => {
    reject(new Error('Revision changed'));
    await saving;
  });
  expect(view.root.findAllByType('textarea')[0].props.value).toBe('Keep after conflict');
  expect(button('Save changes').props.disabled).toBe(false);
  await act(async () => view.unmount());
});

it('shows unallocated time and a canonical Assign content action', async () => {
  state.scheme.entries = [{ id: 12, scheme: 3, week: 7, lesson: 1,
    curriculum_metadata: { flexible: true }, preparation: { state: 'available', lesson_plan: null } }];
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeDetailPage)); });
  expect(JSON.stringify(view.toJSON())).toContain('Unallocated teaching time');
  expect(view.root.findAllByType('a').filter((link) => link.children.join('') === 'Assign content')).toHaveLength(1);
  await act(async () => view.unmount());
});

it('restores suspended classes explicitly and refreshes authoritative shared detail', async () => {
  state.query = new URLSearchParams();
  state.scheme.applications = [{id: 22, cohort_subject: 99, cohort_name: 'Class A', status: 'SUSPENDED'}];
  state.scheme.archived_at = '2026-12-16';
  state.scheme.can_edit = false;
  state.scheme.lifecycle = {unarchive: {allowed: true, blocked_reason: null}};
  state.lifecycle.mockResolvedValue({id: 3, revision: 2});
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeDetailPage)); });
  const restore = view.root.findAllByType('button').find(row => row.children.join('') === 'Restore scheme')!;
  await act(async () => {restore.props.onClick();});
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Detached classes stay detached'));
  const command = state.lifecycle.mock.calls[0][0]('restore-id');
  expect(command).toMatchObject({action: 'unarchive', operation_id: 'restore-id', application: undefined});
  expect(state.refetch).toHaveBeenCalled();
  expect(state.push).toHaveBeenCalledWith('/schemes/3');
  await act(async () => view.unmount());
});
it('keeps a conflicting restoration archived and links to the authorized occupying scheme', async () => {
  state.query = new URLSearchParams();
  state.scheme.archived_at = '2026-12-16';
  state.scheme.applications = [{id: 22, cohort_subject: 99, cohort_name: 'Class A', status: 'SUSPENDED'}];
  state.scheme.lifecycle = {unarchive: {allowed: true, blocked_reason: null}};
  state.lifecycle.mockRejectedValue({response: {data: {error: {code: 'scheme_restore_conflict',
    message: 'Another active scheme covers a class being restored.',
    context: {conflicts: [{scheme_id: 7, application_id: 70}]}}}}});
  let view!: ReactTestRenderer;
  await act(async () => {view = create(createElement(SchemeDetailPage));});
  const restore = view.root.findAllByType('button').find(row => row.children.join('') === 'Restore scheme')!;
  await act(async () => restore.props.onClick());
  expect(state.push).not.toHaveBeenCalled();
  expect(view.root.findAllByType('a').find(row => row.children.join('') === 'Open the current scheme')?.props.href)
    .toBe('/schemes/7?application_id=70');
  await act(async () => view.unmount());
});

it('shows authorized conflict navigation for retained reapplication and clears it on workspace change', async () => {
  state.query = new URLSearchParams('share=1');
  state.scheme.applications = [];
  state.targets = [{id: 99, cohort_name: 'Class A', subject_name: 'Math', eligible: true}];
  state.apply.mockRejectedValue({response: {data: {error: {code: 'scheme_application_exists', context: {scheme_id: 7, application_id: 70}}}}});
  let view!: ReactTestRenderer;
  await act(async () => {view = create(createElement(SchemeDetailPage));});
  const checkbox = view.root.findAllByType('input').find(row => row.props.type === 'checkbox')!;
  await act(async () => checkbox.props.onChange({target: {checked: true}}));
  const apply = view.root.findAllByType('button').find(row => row.children.join('') === 'Apply scheme')!;
  await act(async () => apply.props.onClick());
  const current = () => view.root.findAllByType('a').find(row => row.children.join('') === 'Open the current scheme');
  expect(current()?.props.href).toBe('/schemes/7?application_id=70');
  state.generation++;
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(current()).toBeUndefined();
  await act(async () => view.unmount());
});

it('keeps explicit detached historical context selected instead of falling back to an active class', async () => {
 state.query = new URLSearchParams('application=22&application_mode=historical');
 state.scheme.applications = [
  {id: 22, cohort_subject: 99, cohort_name: 'Former class', status: 'DETACHED'},
  {id: 23, cohort_subject: 100, cohort_name: 'Current class', status: 'ACTIVE'},
 ];
 let view!: ReactTestRenderer;
 await act(async () => {view = create(createElement(SchemeDetailPage));});
 expect(view.root.findAllByType('select').some(row => row.props.value === 'historical:22')).toBe(true);
 expect(view.root.findAllByType('button').some(row => row.children.join('') === 'Use for another class')).toBe(false);
 await act(async () => view.unmount());
});

it.each([
  { fields: {}, status: 'SUSPENDED', retained: true, copy: 'participation is suspended' },
  { fields: {}, status: 'DETACHED', retained: true, copy: 'has ceased participation' },
  { fields: { approved_revision: 4 }, status: 'ACTIVE', retained: false, copy: 'governed by an approved revision' },
  { fields: { archived_at: '2026-12-18', can_edit: false }, status: 'SUSPENDED', retained: true, copy: 'Operational use has been withdrawn' },
  { fields: { is_historical: true }, status: 'HISTORICAL', retained: true, copy: 'historical record for an elapsed academic period' },
  { fields: { can_edit: false }, status: 'ACTIVE', retained: false, copy: 'Modification is currently restricted' },
  { fields: {}, status: 'HISTORICAL', retained: true, copy: 'Modification is currently restricted' },
])('renders accurate read-only context: $copy', async ({ fields, status, retained, copy }) => {
  Object.assign(state.scheme, fields);
  (state.scheme.applications as Array<Record<string, unknown>>)[0].status = status;
  if (retained) state.query.set('application_mode', 'historical');
  state.query.set('entry', '12');
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeDetailPage)); });
  const rendered = JSON.stringify(view.toJSON());
  expect(rendered).toContain(copy);
  if (!state.scheme.is_historical) expect(rendered).not.toContain('historical record');
  expect(view.root.findAllByType('textarea')).toHaveLength(0);
  expect(view.root.findAllByType('button').some(row => row.children.join('') === 'Edit lesson fields')).toBe(false);
  await act(async () => view.unmount());
});

// Mount the real listing card and follow its generated destination into detail.
it.each([
  { usage: false, status: 'ACTIVE', fields: {}, retained: false },
  { usage: true, status: 'ACTIVE', fields: {}, retained: false },
  { usage: true, status: 'DETACHED', fields: {}, retained: true },
  { usage: true, status: 'HISTORICAL', fields: {}, retained: true },
  { usage: true, status: 'SUSPENDED', fields: { archived_at: '2026-12-18' }, retained: true },
  { usage: false, status: 'ACTIVE', fields: { is_historical: true }, retained: true },
  { usage: true, status: 'ACTIVE', fields: { is_historical: true }, retained: true },
  { usage: true, status: 'ACTIVE', fields: { approved_revision: 2 }, retained: false },
  { usage: true, status: 'ACTIVE', fields: { can_edit: false }, retained: false },
])('follows listing context through detail, review and export: %j', async ({ usage, status, fields, retained }) => {
  Object.assign(state.scheme, fields);
  (state.scheme.applications as Array<{status: string}>)[0].status = status;
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeCard, {
    scheme: state.scheme as unknown as SchemeOfWork, includeRetained: usage,
    downloading: false, onOpen: vi.fn(), onDownloadDocx: vi.fn(),
  })); });
  const link = view.root.findAllByType('a').find(row => String(row.props.href).includes('application=22'))!;
  expect(link).toBeDefined();
  state.query = new URL(link.props.href, 'https://example.test').searchParams;
  expect(state.query.get('application_mode') === 'historical').toBe(retained);
  await act(async () => { view.unmount(); view = create(createElement(SchemeDetailPage)); });
  expect(state.detailContext).toHaveBeenLastCalledWith(3, '22', retained ? 'historical' : 'active');
  const selected = view.root.findAllByType('select').find(row => row.props.value === (retained ? 'historical:22' : '22'))!;
  expect(selected.props.value).toBe(retained ? 'historical:22' : '22');
  if (retained || 'approved_revision' in fields || 'can_edit' in fields) {
    expect(view.root.findAllByType('button').some(row => row.children.join('') === 'Edit lesson fields')).toBe(false);
  }
  const review = view.root.findAllByType('button').find(row => row.children.join('') === 'Term review')!;
  await act(async () => review.props.onClick());
  const reviewQuery = new URL(state.push.mock.calls.at(-1)![0], 'https://example.test').searchParams;
  expect(reviewQuery.get('application')).toBe('22');
  expect(reviewQuery.get('application_mode') === 'historical').toBe(retained);
  await act(async () => view.root.findAllByType('button').find(row => row.children.join('') === 'Download Word document')!.props.onClick());
  expect(state.download).toHaveBeenCalled();
  await act(async () => view.unmount());
});

for (const blocked of [{ can_assign: false }, { can_assign: false, archived_at: '2026-12-18' }, { can_assign: false, is_historical: true }, { can_assign: false, approved_revision: 1 }]) {
  it(`uses assignment authority consistently on card and detail: ${JSON.stringify(blocked)}`, async () => {
    state.query = new URLSearchParams('share=1');
    Object.assign(state.scheme, blocked);
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(SchemeDetailPage)); });
    expect(view.root.findAllByType('input').filter(row => row.props.type === 'checkbox')).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).not.toContain('Use for another class');
    await act(async () => view.unmount());
    await act(async () => { view = create(createElement(SchemeCard, { scheme: state.scheme as unknown as SchemeOfWork, downloading: false, onDownloadDocx: vi.fn(), onOpen: vi.fn() })); });
    expect(view.root.findAllByType('a').some(row => String(row.props.href).includes('share=1'))).toBe(false);
    await act(async () => view.unmount());
  });
}

for (const approved of [false, true]) {
  it(`keeps teaching preparation independent of approved content: ${approved}`, async () => {
    Object.assign(state.scheme, { approved_revision: approved ? 2 : null, can_edit: !approved });
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(SchemeDetailPage)); });
    expect(view.root.findAllByType('a').some(row => String(row.props.href).includes('/lesson-plans/new?'))).toBe(true);
    Object.assign(state.scheme, { can_prepare: false });
    await act(async () => view.update(createElement(SchemeDetailPage)));
    expect(view.root.findAllByType('a').some(row => String(row.props.href).includes('/lesson-plans/new?'))).toBe(false);
    (state.scheme.entries as Array<Record<string, unknown>>)[0].preparation = { state: 'existing', lesson_plan: { id: 55, status: 'DRAFT' } };
    await act(async () => view.update(createElement(SchemeDetailPage)));
    expect(view.root.findAllByType('a').some(row => String(row.props.href).includes('/lesson-plans/55?'))).toBe(true);
    await act(async () => view.unmount());
  });
}
it('closes URL initialized assignment discovery when authority is revoked', async () => {
  state.query = new URLSearchParams('share=1');
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeDetailPage)); });
  expect(state.sharing).toHaveBeenLastCalledWith(3, true);
  Object.assign(state.scheme, { can_assign: false });
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(state.sharing).toHaveBeenLastCalledWith(3, false);
  expect(view.root.findAllByType('input').filter(row => row.props.type === 'checkbox')).toHaveLength(0);
  Object.assign(state.scheme, { can_assign: true });
  await act(async () => view.update(createElement(SchemeDetailPage)));
  expect(state.sharing).toHaveBeenLastCalledWith(3, false);
  await act(async () => view.unmount());
});

for (const action of ['archive', 'unarchive', 'remove_application', 'delete']) {
  it(`uses equivalent committed and recovered ${action} navigation and feedback`, async () => {
    vi.stubGlobal('window', { confirm: vi.fn(() => true), location: { origin: 'http://localhost' } });
    const outcomes: unknown[] = [];
    for (const recovered of [false, true]) {
      state.pending = recovered;
      state.query = new URLSearchParams('application=22&returnTo=%2Fschemes%3Fusage%3Dunused');
      state.scheme.lifecycle = { [action]: { allowed: true } };
      const result = { id: 3, revision: 2, action };
      state.lifecycle.mockResolvedValue(result);
      state.recover.mockResolvedValue(result);
      let view!: ReactTestRenderer;
      await act(async () => { view = create(createElement(SchemeDetailPage)); });
      const label = recovered ? 'Confirm original action' : action === 'archive' ? 'Archive scheme' : action === 'unarchive' ? 'Restore scheme' : action === 'delete' ? 'Delete shared plan' : 'Remove from this class';
      await act(async () => { view.root.findAllByType('button').find(row => row.children.join('') === label)!.props.onClick(); });
      outcomes.push([state.push.mock.calls.at(-1), state.toast.mock.calls.at(-1)]);
      await act(async () => view.unmount());
    }
    expect(outcomes[1]).toEqual(outcomes[0]);
    expect(state.push.mock.calls.at(-1)![0]).toBe(action === 'delete' ? '/schemes?usage=unused' : '/schemes/3?returnTo=%2Fschemes%3Fusage%3Dunused');
    expect(state.lifecycle).toHaveBeenCalledTimes(1);
    expect(state.recover).toHaveBeenCalledTimes(1);
  });
}
