import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useLessonPlanCurriculumContext } from './useLessonPlans';
import type { LessonPlanCurriculumContext } from '@/app/core/types/lessonPlanCurriculum';

const api = vi.hoisted(() => ({ getCurriculumContext: vi.fn() }));
vi.mock('@/app/core/api/lessonPlans', () => ({ lessonPlanAPI: api }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 }, activeOrg: { id: 2 }, workspaceGeneration: 3 }) }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let latest: ReturnType<typeof useLessonPlanCurriculumContext>;
function Consumer({ id }: { id: number }) {
    const state = useLessonPlanCurriculumContext(id, 10);
    useEffect(() => { latest = state; }, [state]);
    return null;
}
const missing = { scheme_requirement: { applies: true, scheme_exists: false, state: 'NO_COMPATIBLE_SCHEME' } } as LessonPlanCurriculumContext;
const active = { scheme_requirement: { applies: true, scheme_exists: true, state: 'ACTIVE_APPLICATION' } } as LessonPlanCurriculumContext;
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('scheme requirement resolution', () => {
    it('keeps loading, failure and missing distinct and explicitly retries', async () => {
        api.getCurriculumContext.mockReset();
        let fail!: (reason: unknown) => void;
        api.getCurriculumContext.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        let root!: ReactTestRenderer;
        await act(async () => { root = create(createElement(QueryClientProvider, { client }, createElement(Consumer, { id: 1 }))); });
        expect(latest.loading).toBe(true);
        expect(latest.curriculumContext).toBeNull();
        await act(async () => { fail(new Error('network')); await settle(); });
        expect(latest.error).toBeTruthy();
        expect(latest.curriculumContext).toBeNull();
        api.getCurriculumContext.mockResolvedValueOnce(missing);
        await act(async () => { await latest.refetch(); await settle(); });
        expect(latest.error).toBeNull();
        expect(latest.curriculumContext?.scheme_requirement.state).toBe('NO_COMPATIBLE_SCHEME');
        await act(async () => root.unmount());
        client.clear();
    });

    it('ignores the previous class response and refreshes after returning', async () => {
        api.getCurriculumContext.mockReset();
        let resolveOld!: (value: LessonPlanCurriculumContext) => void;
        api.getCurriculumContext.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; })).mockResolvedValue(missing);
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const render = (id: number) => createElement(QueryClientProvider, { client }, createElement(Consumer, { id }));
        let root!: ReactTestRenderer;
        await act(async () => { root = create(render(1)); });
        await act(async () => { root.update(render(2)); await settle(); });
        await act(async () => { resolveOld(active); await settle(); });
        expect(latest.curriculumContext?.scheme_requirement.scheme_exists).toBe(false);
        await act(async () => root.unmount());
        api.getCurriculumContext.mockResolvedValue(active);
        await act(async () => { root = create(render(2)); });
        await act(async () => { await settle(); });
        expect(latest.curriculumContext?.scheme_requirement.scheme_exists).toBe(true);
        await act(async () => root.unmount());
        client.clear();
    });
});
