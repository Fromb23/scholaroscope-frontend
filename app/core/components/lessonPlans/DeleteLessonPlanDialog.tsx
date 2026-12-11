'use client';
import Modal from '@/app/components/ui/Modal';
import { Button } from '@/app/components/ui/Button';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import type { LessonPlan } from '@/app/core/types/lessonPlans';
import type { useLessonPlanDeletion } from '@/app/core/hooks/useLessonPlanDeletion';
export function DeleteLessonPlanDialog({ plan, deletion }: {
    plan: LessonPlan; deletion: ReturnType<typeof useLessonPlanDeletion>;
}) {
    const pending = deletion.command.hasPendingOperation;
    return <Modal isOpen={deletion.open} onClose={deletion.close} title="Delete lesson plan" size="sm" closeDisabled={deletion.busy}>
        <p>Delete ?{plan.title}?? Linked academic records will be preserved. The preparation will be removed from active lists and retained for audited recovery.</p>
        {!plan.can_delete && !pending ? <p role="status">{plan.delete_blocked_reason ?? 'Deletion is unavailable. Refresh the lesson plan.'}</p> : null}
        {pending ? <p role="status">A deletion request is pending. Retry the same request to check its result.</p> : null}
        {deletion.command.storageMessage ? <p role="status">{deletion.command.storageMessage}</p> : null}
        {deletion.error ? <ErrorBanner message={deletion.error} onDismiss={deletion.dismissError} /> : null}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={deletion.close} disabled={deletion.busy}>Cancel</Button>
            <Button variant="danger" onClick={() => void deletion.confirm()} disabled={deletion.busy || (!plan.can_delete && !pending)}>
                {deletion.busy ? 'Deleting?' : pending ? 'Retry deletion' : 'Delete lesson plan'}
            </Button>
        </div>
    </Modal>;
}
