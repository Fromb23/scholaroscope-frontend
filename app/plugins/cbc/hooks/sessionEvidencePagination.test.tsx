import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/app/core/api/client';
import { useSessionEvidenceRead } from '@/app/plugins/cbc/hooks/useCBC';
function SessionEvidenceRead({ sessionId }: { sessionId: number; completed: boolean }) {
  const q = useSessionEvidenceRead(sessionId);
  const records = q.data?.pages.flatMap((p) => p.results) ?? [];
  return (
    <div>
      {q.isPending ? (
        'Loading recorded evidence'
      ) : q.isError && !q.data ? (
        <p role="alert">could not be loaded</p>
      ) : q.data?.pages[0].count === 0 ? (
        'No evidence recorded'
      ) : (
        <>
          <p>{q.data?.pages[0].count} evidence records</p>
          {records.map((r) => (
            <p key={r.id}>{r.student_name}</p>
          ))}
        </>
      )}
      {q.hasNextPage ? (
        <button onClick={() => void q.fetchNextPage()}>
          {q.isFetchingNextPage
            ? 'Loading more evidence'
            : q.isFetchNextPageError
              ? 'Retry loading more'
              : 'Load more'}
        </button>
      ) : null}
    </div>
  );
}
const auth = vi.hoisted(() => ({ activeOrg: { id: 5 }, user: { id: 7 }, workspaceGeneration: 1 }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/app/core/api/client', () => ({
  apiClient: { get: vi.fn(), defaults: { baseURL: 'https://api.scholaroscope.com/api' } },
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
const next =
  'https://api.scholaroscope.com/api/cbc/evidence/?page=2&source_id=80&source_type=SESSION';
function page(count = 48, offset = 0, link: string | null = next) {
  return {
    count,
    next: link,
    previous: null,
    results: Array.from({ length: Math.min(count, 10) }, (_, i) => ({
      id: offset + i,
      student_name: `Learner ${offset + i}`,
      learning_outcome_code: 'READ',
      learning_outcome_description: 'Read a passage',
      evaluation_type_display: 'Rubric',
      rubric_level_label: 'Meeting expectations',
      numeric_score: null,
      narrative: 'Fluent',
      observed_at: '2026-12-11',
    })),
  };
}
let view: ReactTestRenderer;
let client: QueryClient;
const text = () => JSON.stringify(view.toJSON());
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
async function mount() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await act(async () => {
    view = create(
      <QueryClientProvider client={client}>
        <SessionEvidenceRead sessionId={80} completed />
      </QueryClientProvider>,
    );
  });
  await settle();
}
async function more() {
  await act(async () => {
    view.root.findAllByType('button')[0].props.onClick();
  });
  await settle();
}
afterEach(async () => {
  if (view) await act(async () => view.unmount());
  client?.clear();
  vi.resetAllMocks();
  auth.activeOrg.id = 5;
  auth.workspaceGeneration = 1;
});
describe('lesson recorded evidence pagination', () => {
  it('renders the production envelope and loads subsequent records with fixed session filters, read-only after completion', async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: page() })
      .mockResolvedValueOnce({ data: page(48, 10, null) });
    await mount();
    expect(text()).toContain('48');
    expect(text()).toContain('evidence records');
    expect(text()).toContain('Learner 0');
    expect(text()).not.toContain('No evidence recorded');
    expect(view.root.findAllByType('button')).toHaveLength(1);
    await more();
    expect(text()).toContain('Learner 19');
    expect(apiClient.get).toHaveBeenLastCalledWith(
      '/cbc/evidence/',
      expect.objectContaining({ params: { source_type: 'SESSION', source_id: 80, page: '2' } }),
    );
    expect(view.root.findAllByType('button')).toHaveLength(0);
  });
  it.each([{ response: { status: 403 } }, new Error('offline')])(
    'handles initial failures without claiming no evidence',
    async (error) => {
      vi.mocked(apiClient.get).mockRejectedValue(error);
      await mount();
      expect(text()).not.toContain('No evidence recorded');
      expect(view.root.findAllByProps({ role: 'alert' })).toHaveLength(1);
    },
  );
  it('renders successful zero count', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: page(0, 0, null) });
    await mount();
    expect(text()).toContain('No evidence recorded');
  });
  it('rejects malformed success envelopes', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: {} });
    await mount();
    expect(text()).toContain('could not be loaded');
    expect(text()).not.toContain('No evidence recorded');
  });
  it('retains records while loading and after a page failure, then retries', async () => {
    let reject!: (error: Error) => void;
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: page() })
      .mockImplementationOnce(
        () =>
          new Promise((_, fail) => {
            reject = fail;
          }),
      )
      .mockResolvedValueOnce({ data: page(48, 10, null) });
    await mount();
    await more();
    expect(text()).toContain('Loading more evidence');
    expect(text()).toContain('Learner 0');
    await act(async () => reject(new Error('offline')));
    await settle();
    expect(text()).toContain('Retry loading more');
    expect(text()).toContain('Learner 0');
    await more();
    expect(text()).toContain('Learner 19');
  });
  it('shows initial loading and rejects prior session/workspace results during navigation', async () => {
    let resolve!: (value: unknown) => void;
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: page() })
      .mockImplementation(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      );
    await mount();
    await act(async () =>
      view.update(
        <QueryClientProvider client={client}>
          <SessionEvidenceRead sessionId={81} completed />
        </QueryClientProvider>,
      ),
    );
    expect(text()).toContain('Loading recorded evidence');
    expect(text()).not.toContain('Learner 0');
    auth.activeOrg.id = 6;
    auth.workspaceGeneration = 2;
    const oldResolve = resolve;
    await act(async () =>
      view.update(
        <QueryClientProvider client={client}>
          <SessionEvidenceRead sessionId={81} completed />
        </QueryClientProvider>,
      ),
    );
    await act(async () => oldResolve({ data: page() }));
    await settle();
    expect(text()).not.toContain('Learner 0');
  });
});
