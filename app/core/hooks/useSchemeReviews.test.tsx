import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { useSchemeReviews } from './useSchemeReviews';
const state = vi.hoisted(() => ({ org: 2, actor: 1, generation: 1, read: vi.fn() }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    activeOrg: { id: state.org },
    user: { id: state.actor },
    workspaceGeneration: state.generation,
    activeOperatingContext: 'MY_TEACHING',
    capabilities: { can_teach: true },
  }),
}));
vi.mock('@/app/core/api/schemes', () => ({
  schemesAPI: { getTeacherSummary: (...args: unknown[]) => state.read(...args) },
}));
vi.mock('@/app/core/lib/lessonPlanEvents', () => ({
  subscribeToLessonPlanDataChanged: () => () => {},
}));
vi.mock('@/app/core/lib/sessionEvents', () => ({ subscribeToSessionDataChanged: () => () => {} }));
function Harness() {
  const query = useSchemeReviews();
  return createElement('p', null, JSON.stringify(query.data ?? null));
}
it('rejects a late summary from a prior actor/workspace generation', async () => {
  let release!: (value: object) => void;
  state.read
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    )
    .mockResolvedValue({ results: [], count: 0, historical_only: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const render = () => createElement(QueryClientProvider, { client }, createElement(Harness));
  let view!: ReactTestRenderer;
  await act(async () => {
    view = create(render());
  });
  state.org = 3;
  state.actor = 4;
  state.generation++;
  await act(async () => {
    view.update(render());
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  await act(async () => {
    release({ results: [{ class_name: 'Private former class' }] });
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(JSON.stringify(view.toJSON())).not.toContain('Private former class');
  expect(JSON.stringify(view.toJSON())).toContain('historical_only');
  await act(async () => view.unmount());
  client.clear();
});
