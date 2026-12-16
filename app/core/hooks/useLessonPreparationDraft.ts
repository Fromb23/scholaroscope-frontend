import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { useClassroomDraft } from '@/app/core/drafts/classroomDraft';
import type { PlannedOutcome, ReferencePageInput } from '@/app/core/types/lessonPlans';

export interface PreparationDraft {
    title: string;
    theme: string;
    references: ReferencePageInput[];
    outcomes: PlannedOutcome[];
}
const empty: PreparationDraft = { title: '', theme: '', references: [], outcomes: [] };

export function useLessonPreparationDraft(cohortSubjectId: number | null, termId: number | null,
    restore: (draft: PreparationDraft) => void, entryApplication = '') {
    const { user, activeOrg, workspaceGeneration } = useAuth();
    const draft = useClassroomDraft({
        scope: user?.id && activeOrg?.id && cohortSubjectId && termId
            ? { userId: user.id, organizationId: activeOrg.id, domain: 'lesson-preparation', recordId: `${cohortSubjectId}:${termId}${entryApplication ? `:${entryApplication}` : ''}` } : null,
        enabled: Boolean(user?.id && activeOrg?.id && cohortSubjectId && termId),
        workspaceGeneration,
        validate: (payload) => !payload.rows.preparation || (typeof payload.rows.preparation.title?.local === 'string'
            && typeof payload.rows.preparation.theme?.local === 'string'
            && Array.isArray(payload.rows.preparation.references?.local)
            && Array.isArray(payload.rows.preparation.outcomes?.local)),
    });
    const key = `${user?.id}:${activeOrg?.id}:${workspaceGeneration}:${cohortSubjectId}:${termId}:${entryApplication}`;
    const [hydratedKey, setHydratedKey] = useState<string | null>(null);
    const hydrated = useRef<string | null>(null);
    const context = useRef(key);
    useEffect(() => {
        if (context.current !== key) {
            context.current = key;
            restore(empty);
            return;
        }
        if (draft.storageState === 'loading' || hydrated.current === key) return;
        hydrated.current = key;
        setHydratedKey(key);
        const row = draft.payload.rows.preparation;
        if (row) restore({ title: row.title.local as string, theme: row.theme.local as string,
            references: row.references.local as ReferencePageInput[], outcomes: row.outcomes.local as PlannedOutcome[] });
    }, [key, draft.payload, draft.storageState, restore]);
    const save = async (values: PreparationDraft) => {
        draft.updatePayload(() => ({ rows: { preparation: Object.fromEntries(
            Object.entries(values).map(([field, local]) => [field, { base: empty[field as keyof PreparationDraft], local }]),
        ) } }));
        await draft.persistSnapshot(draft.snapshot());
    };
    return { save, ready: hydratedKey === key, storageState: draft.storageState, hasDraft: Boolean(draft.payload.rows.preparation) };
}
