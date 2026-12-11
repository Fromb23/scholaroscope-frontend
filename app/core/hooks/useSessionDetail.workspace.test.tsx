import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useSessionDetail } from './useSessions';

const mocks = vi.hoisted(() => ({ getById: vi.fn(), recordDelivery: vi.fn() }));
vi.mock('@/app/core/api/sessions', () => ({ sessionAPI: mocks, attendanceAPI: {}, sessionCohortAPI: {} }));
vi.mock('@/app/core/hooks/useProtectedCommand', () => ({ useProtectedCommand: vi.fn() }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('session workspace isolation', () => {
  it('rejects a late session read after workspace generation changes', async () => {
    let resolveOld!: (value: unknown) => void;
    mocks.getById.mockReset().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValue({ id: 79, title: 'Current workspace' });
    let latest!: ReturnType<typeof useSessionDetail>;
    function Consumer({ scope }: { scope: string }) { const value = useSessionDetail(79, { workspaceScope: scope }); useEffect(() => { latest = value; }, [value]); return null; }
    const client = new QueryClient();
    const tree = (scope: string) => createElement(QueryClientProvider, { client }, createElement(Consumer, { scope }));
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(tree('1:10:1')); });
    await act(async () => { renderer.update(tree('2:10:2')); });
    expect(latest.session?.title).toBe('Current workspace');
    await act(async () => { resolveOld({ id: 79, title: 'Old workspace' }); });
    expect(latest.session?.title).toBe('Current workspace');
    await act(async () => renderer.unmount());
    client.clear();
  });

  it('does not apply a reflection-save response to a new workspace', async () => {
    mocks.getById.mockReset().mockResolvedValue({ id: 79, title: 'Workspace' });
    let resolveSave!: (value: unknown) => void;
    mocks.recordDelivery.mockReset().mockImplementationOnce(() => new Promise(resolve => { resolveSave = resolve; }));
    let latest!: ReturnType<typeof useSessionDetail>;
    function Consumer({ scope }: { scope: string }) { const value = useSessionDetail(79, { workspaceScope: scope }); useEffect(() => { latest = value; }, [value]); return null; }
    const client = new QueryClient();
    const tree = (scope: string) => createElement(QueryClientProvider, { client }, createElement(Consumer, { scope }));
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(tree('1:10:1')); });
    const pending = latest.recordDelivery({ delivery_status: 'TAUGHT', reflection: 'Saved reflection' });
    await act(async () => { renderer.update(tree('2:10:2')); });
    await act(async () => { resolveSave({ id: 79, title: 'Old saved lesson' }); await pending; });
    expect(await pending).toBeNull();
    expect(latest.session?.title).toBe('Workspace');
    await act(async () => renderer.unmount());
    client.clear();
  });
});
