'use client';
import { useRef, useState } from 'react';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import { emitLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { resolveErrorMessage } from '@/app/core/errors';
import type { LessonPlan } from '@/app/core/types/lessonPlans';

export function useLessonPlanDeletion(plan: LessonPlan | null, onDeleted?: () => void) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const submitting = useRef(false);
    const command = useProtectedCommand({
        domain: 'lesson-deletion', recordId: 'pending-deletion', enabled: open || !plan,
        validateContent: content => Number.isInteger(content.lesson_plan_id) && content.lesson_plan_id > 0 && content.expected_revision === 0,
        execute: ({ lesson_plan_id, ...payload }: { operation_id: string; expected_revision: number; lesson_plan_id: number }) => lessonPlanAPI.delete(lesson_plan_id, payload),
    });
    const confirm = async () => {
        if (submitting.current || (!plan && !command.hasPendingOperation)) return;
        submitting.current = true; setBusy(true); setError(null);
        try {
            const pending = command.currentPendingOperation();
            if (pending && plan && pending.lesson_plan_id !== plan.id) {
                throw new Error('Recover the pending deletion from the lesson-plan list before deleting another plan.');
            }
            await command.submit(operation_id => ({ operation_id, expected_revision: 0, lesson_plan_id: plan!.id }));
            setOpen(false); emitLessonPlanDataChanged(); onDeleted?.();
        } catch (reason) {
            setError(resolveErrorMessage(reason, 'Could not delete this lesson plan. Retry to recover an uncertain request.'));
            emitLessonPlanDataChanged();
        } finally { submitting.current = false; setBusy(false); }
    };
    return { open, busy, error, dismissError: () => setError(null), command, confirm, close: () => { if (!busy) setOpen(false); },
        item: { label: 'Delete lesson plan', destructive: true, onSelect: () => setOpen(true) } };
}
