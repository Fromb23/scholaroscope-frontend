import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useSchemePreparation } from './useSchemePreparation';
const auth = vi.hoisted(() => ({ user: { id: 1 }, activeOrg: { id: 2 }, workspaceGeneration: 1 }));
const api = vi.hoisted(() => ({ getPreparationContext: vi.fn() }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/app/core/api/schemes', () => ({ schemesAPI: api }));
vi.mock('@/app/core/api/lessonPlans', () => ({ lessonPlanAPI: {} }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let latest: ReturnType<typeof useSchemePreparation>;
function Consumer({ application }: { application: number }) {
    const state = useSchemePreparation(10, application);
    useEffect(() => { latest = state; }, [state]);
    return null;
}
describe('scheme preparation context fencing', () => {
    it('rejects late responses after class and workspace changes', async () => {
        let resolveOld!: (value: unknown) => void;
        api.getPreparationContext.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
            .mockResolvedValue({ scheme_application: 22, cohort_subject: 99, planned_outcomes: [], lesson_plan: null });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const view = (application: number) => createElement(QueryClientProvider, { client }, createElement(Consumer, { application }));
        let root!: ReactTestRenderer;
        await act(async () => { root = create(view(21)); });
        expect(latest.isPending).toBe(true);
        auth.activeOrg.id = 3; auth.workspaceGeneration++;
        await act(async () => { root.update(view(22)); });
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
        expect(latest.data?.scheme_application).toBe(22);
        await act(async () => { resolveOld({ scheme_application: 21 }); await new Promise((resolve) => setTimeout(resolve, 5)); });
        expect(latest.data?.scheme_application).toBe(22);
        await act(async () => root.unmount());
        client.clear();
    });
});
