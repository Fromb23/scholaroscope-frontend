import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>,
  next: null as string | null,
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: state.replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.next ? { next: state.next } : {}),
}));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/app/core/components/auth/AuthFrame', () => ({ AuthFrame: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/app/core/components/public/ScholaroscopeHomeLogo', () => ({ ScholaroscopeHomeLogo: () => null }));

import { LoginPage } from './LoginPage';
import { DashboardResolver } from '@/app/core/components/dashboard/DashboardResolver';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const tpCapabilities = {
  workspace_mode: 'ADMISSION_ONLY',
  workspace_behavior: 'ADMISSION_ONLY',
  product_capabilities: { teaching_practice: { enabled: true } },
  authorization: { permission_keys: ['teaching_practice.lobby.view'], operating_contexts: [] },
};

describe('workspace entry navigation', () => {
  let renderer: ReactTestRenderer | null = null;

  beforeEach(() => {
    state.replace.mockReset();
    state.next = null;
    state.auth = {};
  });
  afterEach(() => {
    act(() => renderer?.unmount());
    renderer = null;
  });

  it('sends a fresh TP login to the lobby without a saved operating context', async () => {
    state.auth = { login: vi.fn().mockResolvedValue({ capabilities: tpCapabilities }), acceptInvite: vi.fn() };
    await act(async () => { renderer = create(createElement(LoginPage)); });
    const form = renderer!.root.findByType('form');
    await act(async () => { await form.props.onSubmit({ preventDefault: vi.fn() }); });
    expect(state.replace).toHaveBeenCalledWith('/teaching-practice');
  });

  it('preserves an authorized deep link for TP login', async () => {
    state.next = '/teaching-practice?section=placement';
    state.auth = { login: vi.fn().mockResolvedValue({ capabilities: tpCapabilities }), acceptInvite: vi.fn() };
    await act(async () => { renderer = create(createElement(LoginPage)); });
    await act(async () => { await renderer!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() }); });
    expect(state.replace).toHaveBeenCalledWith(state.next);
  });

  it('dispatches restored and direct dashboard sessions, and stops after TP revocation', () => {
    state.auth = { user: { id: 7, is_superadmin: false }, loading: false, activeOperatingContext: null, capabilities: tpCapabilities };
    act(() => { renderer = create(createElement(DashboardResolver)); });
    expect(state.replace).toHaveBeenCalledWith('/teaching-practice');

    state.replace.mockClear();
    state.auth = { ...state.auth, capabilities: { ...tpCapabilities, authorization: { ...tpCapabilities.authorization, permission_keys: [] } } };
    act(() => renderer!.update(createElement(DashboardResolver)));
    expect(state.replace).not.toHaveBeenCalled();
    expect(JSON.stringify(renderer!.toJSON())).toContain('Workspace access unavailable');
  });
});
