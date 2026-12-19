import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { useSchemeDetail } from './useSchemes';

const state = vi.hoisted(() => ({
  auth: { activeOrg: { id: 1 }, user: { id: 2 }, workspaceGeneration: 1 },
  getScheme: vi.fn(),
  getSchemeWeeks: vi.fn().mockResolvedValue([]),
  changed: () => {},
}));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/app/core/api/schemes', () => ({ schemesAPI: state }));
vi.mock('@/app/core/hooks/useProtectedCommand', () => ({ useProtectedCommand: () => ({}) }));
vi.mock('@/app/core/lib/sessionEvents', () => ({
  subscribeToSessionDataChanged: (callback: () => void) => {
    state.changed = callback;
    return () => { state.changed = () => {}; };
  },
}));
vi.mock('@/app/core/runtime/workspaceGeneration', () => ({
  captureWorkspaceAuthority: () => state.auth.workspaceGeneration,
  isWorkspaceAuthorityCurrent: (generation: number) => generation === state.auth.workspaceGeneration,
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('refreshes selected application delivery after session changes and fences former workspace responses', async () => {
  let latest!: ReturnType<typeof useSchemeDetail>;
  function Harness() { latest = useSchemeDetail(3, '22'); return null; }
  state.getScheme.mockResolvedValue({ id: 3, title: 'Initial teaching' });
  let view!: ReturnType<typeof create>;
  await act(async () => { view = create(createElement(Harness)); });
  expect(latest.scheme?.title).toBe('Initial teaching');
  let finish!: (value: unknown) => void;
  state.getScheme.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => state.changed());
  state.auth.workspaceGeneration++;
  state.auth.activeOrg.id = 4;
  state.getScheme.mockResolvedValue({ id: 3, title: 'Current workspace teaching' });
  await act(async () => view.update(createElement(Harness)));
  await act(async () => finish({ id: 3, title: 'Former workspace delivery' }));
  expect(latest.scheme?.title).toBe('Current workspace teaching');
  expect(state.getScheme).toHaveBeenLastCalledWith(3, '22', 'active');
  await act(async () => view.unmount());
});
