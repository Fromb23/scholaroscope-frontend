import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, expect, it, vi } from 'vitest';
import { SchemeTermReview } from './SchemeTermReview';
import { TeacherSchemeSummary } from './TeacherSchemeSummary';
const state = vi.hoisted(() => ({
  data: {} as object,
  loading: false,
  error: false,
  push: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/app/core/hooks/useSchemeReviews', () => ({
  useSchemeReviews: () => ({
    data: state.data,
    isLoading: state.loading,
    isError: state.error,
    refetch: state.refetch,
  }),
}));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ capabilities: { can_teach: true } }),
}));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: state.push }),
  usePathname: () => '/schemes/4',
  useSearchParams: () =>
    new URLSearchParams('application=9&view=term-review&returnTo=%2Fdashboard'),
}));
const summary = {
  scheme: 4,
  application: 9,
  subject: 'Science',
  level: 'Grade 7',
  class_name: 'East',
  term_name: 'Term One',
  term: 20,
  review_ready: true,
  metrics: {
    planned: 8,
    delivered: 3,
    partial: 1,
    no_record: 1,
    upcoming: 2,
    uncertain: 1,
    additional: 2,
    flexible: 1,
  },
};
beforeEach(() => {
  state.loading = false;
  state.error = false;
  state.push.mockReset();
  state.data = {
    ...summary,
    page: 1,
    count: 21,
    next_term: null,
    records: [
      {
        id: 5,
        focus: 'Practical inquiry',
        week: 2,
        week_id: 12,
        state: 'partial',
        additional: false,
        reflection: 'Revisit practical work.',
        preparation: { lesson_plan: { id: 6, title: 'Inquiry lesson' } },
        sessions: [{ id: 7, title: 'Recorded teaching', date: '2026-01-05' }],
      },
    ],
  };
});
async function mount(component = createElement(SchemeTermReview, { scheme: 4, application: 9 })) {
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(component);
  });
  return view;
}
it('renders recorded metrics, scoped preparation/session links and bounded navigation', async () => {
  const view = await mount();
  expect(JSON.stringify(view.toJSON())).toContain('Partially addressed');
  const links = view.root.findAllByType('a');
  expect(links.find((a) => a.props.href.startsWith('/lesson-plans/6'))!.props.href).toContain(
    'application%3D9',
  );
  expect(links.find((a) => a.props.href.startsWith('/sessions/7'))!.props.href).toContain(
    'returnTo=',
  );
  await act(async () =>
    view.root
      .findAllByType('button')
      .find((b) => b.children.includes('Next records'))!
      .props.onClick(),
  );
  expect(state.push.mock.calls[0][0]).toContain('review_page=2');
  await act(async () => view.unmount());
});
it('does not display cached delivery totals as current when a request fails', async () => {
  state.error = true;
  const view = await mount();
  expect(JSON.stringify(view.toJSON())).toContain('Delivery totals are unavailable');
  expect(JSON.stringify(view.toJSON())).not.toContain('8 planned');
  await act(async () => view.unmount());
});
it('dashboard uses the shared metrics and preserves application and return navigation', async () => {
  state.data = { results: [summary], count: 1, historical_only: false };
  const view = await mount(createElement(TeacherSchemeSummary));
  expect(JSON.stringify(view.toJSON())).toContain('Schemes at a glance');
  const link = view.root.findAllByType('a').find((a) => a.props.href.startsWith('/schemes/4?'))!;
  expect(link.props.href).toContain('application=9');
  expect(link.props.href).toContain('returnTo=');
  await act(async () => view.unmount());
});
