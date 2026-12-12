import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { LinkedLessonAction } from './LinkedLessonAction';
const state = vi.hoisted(() => ({ detail: { session: { id: 80, status: 'SCHEDULED' }, loading: false, error: null as string | null, errorStatus: null as number | null, refetch: vi.fn() }, hook: vi.fn() }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ activeOrg: { id: 3 }, user: { id: 7 }, workspaceGeneration: 2 }) }));
vi.mock('@/app/core/hooks/useSessions', () => ({ useSessionDetail: (...args: unknown[]) => { state.hook(...args); return state.detail; } }));
vi.mock('next/link', () => ({ default: (props: React.ComponentProps<'a'>) => <a {...props} /> }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let view: ReactTestRenderer;
afterEach(async () => { await act(async () => view?.unmount()); state.detail.loading = false; state.detail.error = null; state.detail.errorStatus = null; });
it.each(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'])('navigates the persisted session 80 from preparation 12 for %s', async status => {
    state.detail.session = { id: 80, status };
    await act(async () => { view = create(<LinkedLessonAction sessionId={80} returnTo="/lesson-plans/12" />); });
    const link = view.root.findByType('a');
    const url = new URL(link.props.href, 'https://test');
    expect(url.pathname).toBe('/sessions/80');
    expect(url.searchParams.get('returnTo')).toBe('/lesson-plans/12');
    expect(link.children).toEqual(['View lesson']);
    expect(state.hook).toHaveBeenCalledWith(80, expect.objectContaining({ workspaceScope: '3:7:2', includeOperationalData: false }));
});
it('does not fabricate a link without the one-to-one relationship', async () => {
    await act(async () => { view = create(<LinkedLessonAction sessionId={null} returnTo="/lesson-plans/12" />); });
    expect(view.root.findAllByType('a')).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain('No lesson is linked');
});
it.each([403, 500])('distinguishes access denial and read failure (%s)', async status => {
    state.detail.error = 'Read failed'; state.detail.errorStatus = status;
    await act(async () => { view = create(<LinkedLessonAction sessionId={80} returnTo="/lesson-plans/12" />); });
    expect(view.root.findAllByType('a')).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain(status === 403 ? 'do not have access' : 'could not be checked');
    await act(async () => view.root.findByType('button').props.onClick());
    expect(state.detail.refetch).toHaveBeenCalled();
});
it('keeps loading distinct from missing linkage', async () => {
    state.detail.loading = true;
    await act(async () => { view = create(<LinkedLessonAction sessionId={80} returnTo="/lesson-plans/12" />); });
    expect(JSON.stringify(view.toJSON())).toContain('Checking linked lesson access');
    expect(view.root.findAllByType('a')).toHaveLength(0);
});
