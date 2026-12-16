import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { useLessonPlanDeletion } from './useLessonPlanDeletion';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import { createMemoryClassroomDraftStorage, resetClassroomDraftStorageForTests, setClassroomDraftStorageForTests } from '@/app/core/drafts/classroomDraft';
import type { LessonPlan } from '@/app/core/types/lessonPlans';
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 4 }, activeOrg: { id: 8 }, workspaceGeneration: 1 }) }));
vi.mock('@/app/core/api/lessonPlans', () => ({ lessonPlanAPI: { delete: vi.fn() } }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let latest: ReturnType<typeof useLessonPlanDeletion>;
function Consumer({ plan }: { plan: LessonPlan | null }) {
    const state = useLessonPlanDeletion(plan);
    useEffect(() => { latest = state; }, [state]);
    return null;
}
afterEach(() => { resetClassroomDraftStorageForTests(); vi.resetAllMocks(); });
it('recovers an ambiguous deletion after remount without the deleted lesson row', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    const plan = { id: 12, title: 'Fractions', can_delete: true } as LessonPlan;
    let view: ReactTestRenderer;
    await act(async () => { view = create(createElement(Consumer, { plan })); });
    await act(async () => { latest.item.onSelect(); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    vi.mocked(lessonPlanAPI.delete).mockRejectedValueOnce(new Error('Network lost'));
    await act(async () => { await latest.confirm(); });
    expect(latest.error).toContain('Retry to recover');
    const first = vi.mocked(lessonPlanAPI.delete).mock.calls[0];
    expect(first[0]).toBe(12);
    await act(async () => { view!.unmount(); });
    await act(async () => { view = create(createElement(Consumer, { plan: null })); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(latest.command.hasPendingOperation).toBe(true);
    vi.mocked(lessonPlanAPI.delete).mockResolvedValueOnce();
    await act(async () => { await latest.confirm(); });
    expect(vi.mocked(lessonPlanAPI.delete).mock.calls[1]).toEqual(first);
    expect(latest.command.hasPendingOperation).toBe(false);
    await act(async () => { view!.unmount(); });
});


it('fences repeated confirmation clicks while one request is in flight', async () => {
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
    const plan = { id: 13, title: 'Graphs', can_delete: true } as LessonPlan;
    let view: ReactTestRenderer;
    await act(async () => { view = create(createElement(Consumer, { plan })); });
    await act(async () => { latest.item.onSelect(); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    let accept!: () => void;
    vi.mocked(lessonPlanAPI.delete).mockImplementation(() => new Promise<void>(resolve => { accept = resolve; }));
    let first!: Promise<void>;
    await act(async () => {
        first = latest.confirm();
        await new Promise(resolve => setTimeout(resolve, 20));
        await latest.confirm();
    });
    expect(lessonPlanAPI.delete).toHaveBeenCalledTimes(1);
    await act(async () => { accept(); await first; });
    expect(latest.command.hasPendingOperation).toBe(false);
    await act(async () => { view!.unmount(); });
});
