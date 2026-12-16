/* eslint-disable @typescript-eslint/no-explicit-any */
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { SessionEvidenceRead } from './SessionEvidenceRead';
const state = vi.hoisted(() => ({
  data: undefined as unknown,
  isPending: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
}));
vi.mock('@/app/plugins/cbc/hooks/useCBC', () => ({ useSessionSummary: () => state }));
vi.mock('next/link', () => ({
  default: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let view: ReactTestRenderer;
afterEach(async () => {
  await act(async () => view?.unmount());
  state.data = undefined;
  state.isError = false;
  state.isPending = false;
  state.error = null;
});
it.each([0, 48])(
  'links to the existing workspace without rendering learner records (%s)',
  async (count) => {
    state.data = { evidence: { total_records: count } };
    await act(async () => {
      view = create(<SessionEvidenceRead sessionId={80} completed />);
    });
    const a = view.root.findByType('a');
    const url = new URL(a.props.href, 'https://school.test');
    expect(url.pathname).toBe('/cbc/teaching/sessions/80/outcomes');
    expect(url.searchParams.get('returnTo')).toBe('/sessions/80');
    expect(view.root.findAllByType('li')).toHaveLength(0);
    expect(view.root.findAllByType('details')).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain(count === 0 ? 'No evidence recorded' : '48');
  },
);
it.each(['loading', 'denied', 'failed'])('distinguishes %s from empty', async (kind) => {
  state.isPending = kind === 'loading';
  state.isError = kind !== 'loading';
  state.error = kind === 'denied' ? { response: { status: 403 } } : new Error('offline');
  await act(async () => {
    view = create(<SessionEvidenceRead sessionId={80} completed />);
  });
  const text = JSON.stringify(view.toJSON());
  expect(text).not.toContain('No evidence recorded');
  expect(text).toContain(
    kind === 'loading'
      ? 'Loading recorded evidence'
      : kind === 'denied'
        ? 'do not have access'
        : 'could not be loaded',
  );
});
