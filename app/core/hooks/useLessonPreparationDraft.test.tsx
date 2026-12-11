import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryClassroomDraftStorage, setClassroomDraftStorageForTests, resetClassroomDraftStorageForTests } from '@/app/core/drafts/classroomDraft';
import { useLessonPreparationDraft, type PreparationDraft } from './useLessonPreparationDraft';
const auth = vi.hoisted(() => ({ user: { id: 1 }, activeOrg: { id: 2 }, workspaceGeneration: 1 }));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => auth }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let latest: ReturnType<typeof useLessonPreparationDraft>;
const restore = vi.fn();
function Consumer({ context = '' }: { context?: string }) {
    const state = useLessonPreparationDraft(4, 5, restore, context);
    useEffect(() => { latest = state; }, [state]);
    return null;
}
afterEach(() => resetClassroomDraftStorageForTests());
describe('preparation scheme navigation draft', () => {
    it('keeps entry/application drafts independent within the same class and term', async () => {
        setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
        const values: PreparationDraft = { title: 'Entry A', theme: '', references: [], outcomes: [] };
        let root!: ReactTestRenderer;
        await act(async () => { root = create(createElement(Consumer, { context: '11:21' })); });
        await act(async () => { await latest.save(values); });
        await act(async () => root.unmount());
        restore.mockClear();
        await act(async () => { root = create(createElement(Consumer, { context: '12:21' })); });
        expect(restore).not.toHaveBeenCalledWith(values);
        await act(async () => root.unmount());
        await act(async () => { root = create(createElement(Consumer, { context: '11:21' })); });
        expect(restore).toHaveBeenCalledWith(values);
        await act(async () => root.unmount());
    });
    it('persists preparation before leaving, restores on return and isolates another workspace', async () => {
        setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
        const values: PreparationDraft = { title: 'Fractions', theme: 'Sharing',
            references: [{ resource_title: 'Book', page_start: 2, page_end: 4 }],
            outcomes: [{ plugin: 'cbc', outcome_id: 7, code: '7', text: 'Compare fractions', strand: 'Numbers', sub_strand: 'Fractions' }] };
        let root!: ReactTestRenderer;
        await act(async () => { root = create(createElement(Consumer)); });
        await act(async () => { await latest.save(values); });
        await act(async () => root.unmount());
        restore.mockClear();
        await act(async () => { root = create(createElement(Consumer)); });
        expect(restore).toHaveBeenCalledWith(values);
        await act(async () => root.unmount());
        auth.activeOrg.id = 3; auth.workspaceGeneration++;
        restore.mockClear();
        await act(async () => { root = create(createElement(Consumer)); });
        expect(restore).not.toHaveBeenCalledWith(values);
        await act(async () => root.unmount());
    });
});
