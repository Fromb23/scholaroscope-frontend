import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { SchemeDetailPage } from './SchemeDetailPage';
import type { SchemeGenerationJob } from '@/app/core/types/schemes';
const state = vi.hoisted(() => ({
  query: new URLSearchParams('application=22&week=7'),
  push: vi.fn(),
  toast: vi.fn(),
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
  actor: 1,
  org: 1,
  scheme: {} as Record<string, unknown>,
}));
vi.mock('@/app/components/ui/toast/useToast', () => ({
  useToast: () => ({ showToast: state.toast }),
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: state.id }),
  usePathname: () => `/schemes/${state.id}`,
  useSearchParams: () => state.query,
  useRouter: () => ({ push: state.push }),
}));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: state.actor },
    activeOrg: { id: state.org },
    workspaceGeneration: state.generation,
  }),
}));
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
vi.mock('@/app/core/hooks/useSchemes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/core/hooks/useSchemes')>();
  return {
    ...actual,
    useSchemeLifecycle: () => ({}),
    useSchemeTeachingDetails: () => state.teaching,
  };
});
vi.mock('@/app/core/hooks/useProtectedCommand', () => ({ useProtectedCommand: () => ({}) }));
const api = vi.hoisted(() => ({ detail: vi.fn(), targets: vi.fn(), apply: vi.fn() }));
vi.mock('@/app/core/api/schemes', () => ({
  schemesAPI: {
    getScheme: (...args: unknown[]) => api.detail(...args),
    getSchemeWeeks: async () => [],
    getCompatibleCohortSubjects: (...args: unknown[]) => api.targets(...args),
    applyToCohortSubjects: (...args: unknown[]) => api.apply(...args),
  },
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
  state.actor = 1;
  state.org = 1;
  api.detail.mockReset();
  api.targets.mockReset();
  api.apply.mockReset();
  state.toast.mockClear();
  state.id = '3';
  state.generation = 1;
  state.query = new URLSearchParams('application=22&week=7');
  state.push.mockClear();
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
    can_edit: true,
    can_assign: true,
    can_prepare: true,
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

const events = vi.hoisted(() => ({ refresh: () => {} }));
vi.mock('@/app/core/lib/lessonPlanEvents', () => ({
  subscribeToLessonPlanDataChanged: (fn: () => void) => {
    events.refresh = fn;
    return () => {};
  },
}));
vi.mock('@/app/core/lib/sessionEvents', () => ({
  subscribeToSessionDataChanged: () => () => {},
}));
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function mount() {
  state.query = new URLSearchParams('share=1&cohort_subject=101');
  const detail = deferred<Record<string, unknown>>();
  const targets = deferred<Array<Record<string, unknown>>>();
  api.detail.mockReturnValue(detail.promise);
  api.targets.mockReturnValue(targets.promise);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const render = () =>
    createElement(QueryClientProvider, { client }, createElement(SchemeDetailPage));
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(render());
  });
  const update = async () => {
    await act(async () => view.update(render()));
  };
  const close = async () => {
    await act(async () => view.unmount());
    client.clear();
  };
  const button = (label: string) =>
    view.root.findAllByType('button').find((row) => row.children.join('') === label);
  const checks = () =>
    view.root.findAllByType('input').filter((row) => row.props.type === 'checkbox');
  const flush = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  };
  return { detail, targets, view, update, close, button, checks, flush };
}
it('retains initial intent and class through real detail loading and discovers exactly once', async () => {
  const h = await mount();
  expect(api.targets).not.toHaveBeenCalled();
  expect(api.apply).not.toHaveBeenCalled();
  await act(async () => h.detail.resolve(state.scheme));
  expect(api.targets).toHaveBeenCalledTimes(1);
  await act(async () => h.targets.resolve([{ id: 101, cohort_name: 'C', eligible: true }]));
  await h.flush();
  expect(h.checks()[0].props.checked).toBe(true);
  api.apply.mockResolvedValue([]);
  await act(async () => h.button('Apply scheme')!.props.onClick());
  expect(api.apply).toHaveBeenCalledWith(3, [101]);
  await h.close();
});
for (const outcome of ['denied', 'failed', 'missing', 'historical'])
  it(`blocks all assignment HTTP work after ${outcome} detail loading`, async () => {
    const h = await mount();
    expect(api.targets).not.toHaveBeenCalled();
    await act(async () => {
      if (outcome === 'failed') h.detail.reject(new Error('failed'));
      else
        h.detail.resolve(
          outcome === 'missing'
            ? (null as unknown as Record<string, unknown>)
            : {
                ...state.scheme,
                can_assign: outcome !== 'denied',
                is_historical: outcome === 'historical',
              },
        );
    });
    expect(h.button('Apply scheme')).toBeUndefined();
    expect(api.targets).not.toHaveBeenCalled();
    expect(api.apply).not.toHaveBeenCalled();
    await h.close();
  });
it('cancels in-flight discovery on revocation and cannot reopen on late data or restored authority', async () => {
  const h = await mount();
  await act(async () => h.detail.resolve(state.scheme));
  const signal = api.targets.mock.calls[0][1] as AbortSignal;
  api.detail.mockResolvedValue({ ...state.scheme, can_assign: false });
  await act(async () => events.refresh());
  expect(signal.aborted).toBe(true);
  await act(async () => h.targets.resolve([{ id: 101, eligible: true }]));
  await h.flush();
  expect(h.button('Apply scheme')).toBeUndefined();
  api.detail.mockResolvedValue(state.scheme);
  await act(async () => events.refresh());
  expect(h.button('Apply scheme')).toBeUndefined();
  await act(async () => h.button('Use for another class')!.props.onClick());
  await h.flush();
  expect(h.checks()).toHaveLength(1);
  expect(h.checks().every((row) => !row.props.checked)).toBe(true);
  expect(api.apply).not.toHaveBeenCalled();
  await h.close();
});
it('preserves intent through background loading but cancellation survives later refreshes', async () => {
  const h = await mount();
  await act(async () => h.detail.resolve(state.scheme));
  await act(async () => h.targets.resolve([{ id: 101, eligible: true }]));
  await h.flush();
  const refresh = deferred<Record<string, unknown>>();
  api.detail.mockReturnValue(refresh.promise);
  await act(async () => events.refresh());
  await act(async () => refresh.resolve(state.scheme));
  await h.flush();
  expect(h.checks()[0].props.checked).toBe(true);
  await act(async () => h.button('Cancel')!.props.onClick());
  api.detail.mockResolvedValue(state.scheme);
  await act(async () => events.refresh());
  expect(h.button('Apply scheme')).toBeUndefined();
  expect(api.apply).not.toHaveBeenCalled();
  await h.close();
});
for (const scope of ['scheme', 'workspace', 'actor'])
  it(`discards loading intent and late detail across ${scope} changes`, async () => {
    const h = await mount();
    const next = deferred<Record<string, unknown>>();
    api.detail.mockReturnValue(next.promise);
    if (scope === 'scheme') state.id = '4';
    else if (scope === 'actor') state.actor = 2;
    else {
      state.org = 2;
      state.generation++;
    }
    await h.update();
    await act(async () => h.detail.resolve(state.scheme));
    expect(api.targets).not.toHaveBeenCalled();
    await act(async () => next.resolve({ ...state.scheme, id: Number(state.id) }));
    expect(h.button('Apply scheme')).toBeUndefined();
    expect(api.targets).not.toHaveBeenCalled();
    expect(api.apply).not.toHaveBeenCalled();
    await h.close();
  });
for (const scope of ['scheme', 'workspace', 'actor']) {
  it(`cancels discovery and clears selected classes across an authorized ${scope} switch`, async () => {
    const h = await mount();
    await act(async () => h.detail.resolve(state.scheme));
    const signal = api.targets.mock.calls[0][1] as AbortSignal;
    const next = deferred<Record<string, unknown>>();
    api.detail.mockReturnValue(next.promise);
    if (scope === 'scheme') state.id = '4';
    else if (scope === 'actor') state.actor = 2;
    else {
      state.org = 2;
      state.generation++;
    }
    await h.update();
    expect(signal.aborted).toBe(true);
    await act(async () => h.targets.resolve([{ id: 101, eligible: true }]));
    await act(async () => next.resolve({ ...state.scheme, id: Number(state.id) }));
    await h.flush();
    expect(api.targets).toHaveBeenCalledTimes(1);
    expect(h.button('Apply scheme')).toBeUndefined();
    expect(api.apply).not.toHaveBeenCalled();
    await act(async () => h.button('Use for another class')!.props.onClick());
    await h.flush();
    expect(h.checks()).toHaveLength(1);
    expect(h.checks().every((row) => !row.props.checked)).toBe(true);
    await h.close();
  });
}
