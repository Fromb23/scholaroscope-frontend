'use client';
import { useLessonPlanDeletion } from '@/app/core/hooks/useLessonPlanDeletion';
import { Button } from '@/app/components/ui/Button';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
export function LessonPlanDeletionRecovery() {
    const deletion = useLessonPlanDeletion(null);
    if (!deletion.command.hasPendingOperation) return null;
    return <div className="rounded-lg border p-3" role="status">
        <p>A lesson-plan deletion request is awaiting confirmation. Recover its result before deleting another plan.</p>
        {deletion.error ? <ErrorBanner message={deletion.error} onDismiss={deletion.dismissError} /> : null}
        <Button size="sm" disabled={deletion.busy} onClick={() => void deletion.confirm()}>
            {deletion.busy ? 'Checking deletion?' : 'Recover deletion result'}
        </Button>
    </div>;
}
