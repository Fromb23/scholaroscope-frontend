import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, expect, it, vi } from 'vitest';
import { SchemeDetailPage } from './SchemeDetailPage';
const state = vi.hoisted(() => ({
  query: new URLSearchParams('application=22&week=7'),
  push: vi.fn(),
  scheme: {} as Record<string, unknown>,
  weeks: [
    { id: 7, week_number: 1, week_type: 'TEACHING', label: '', notes: '', affects_learning: true },
    { id: 8, week_number: 2, week_type: 'TEACHING' },
  ],
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '3' }),
  usePathname: () => '/schemes/3',
  useSearchParams: () => state.query,
  useRouter: () => ({ push: state.push }),
}));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 }, activeOrg: { id: 1 }, workspaceGeneration: 1 }),
}));
vi.mock('@/app/core/pageIdentity/PageTitleProvider', () => ({ useSemanticPageTitle: vi.fn() }));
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
  useSchemeDetail: () => ({ scheme: state.scheme, weeks: state.weeks, refetch: vi.fn() }),
  useSchemeSharing: () => ({ targets: {} }),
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
  state.query = new URLSearchParams('application=22&week=7');
  state.push.mockClear();
  state.scheme = {
    id: 3,
    title: 'Full saved scheme title for a very long curriculum topic',
    status_display: 'Generated',
    can_edit: true,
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
    .find((b) => b.children.join('') === 'Previous')!;
  expect(previous.props.disabled).toBe(true);
  const next = view.root.findAllByType('button').find((b) => b.children.join('') === 'Next')!;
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
      .find((b) => b.children.join('') === 'Edit teacher draft fields')!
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
    view.root.findAllByType('button').find((row) => row.children.join('') === 'Next')!.props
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
