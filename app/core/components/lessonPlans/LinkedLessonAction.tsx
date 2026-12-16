'use client';

import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';
import { useSessionDetail } from '@/app/core/hooks/useSessions';
import type { SessionReadAuthorityMode } from '@/app/core/api/sessions';
import { parseAppDestination } from '@/app/core/auth/navigation';

export function LinkedLessonAction({ sessionId, returnTo, authorityMode }: {
    sessionId: number | null;
    returnTo: string;
    authorityMode?: SessionReadAuthorityMode;
}) {
    const { activeOrg, user, workspaceGeneration } = useAuth();
    const detail = useSessionDetail(sessionId, {
        workspaceScope: `${activeOrg?.id}:${user?.id}:${workspaceGeneration}`,
        includeOperationalData: false,
        authorityMode,
    });
    if (!sessionId) return <p className="text-sm theme-muted">No lesson is linked to this preparation.</p>;
    if (detail.loading) return <p role="status" className="text-sm theme-muted">Checking linked lesson access…</p>;
    if (detail.error || !detail.session || detail.session.id !== sessionId) {
        return <div className="text-sm theme-muted" role="status">
            {detail.errorStatus === 403 ? 'You do not have access to the linked lesson.' : detail.errorStatus === 404 ? 'The linked lesson is unavailable to your account.' : 'Linked lesson access could not be checked.'}
            <button type="button" className="ml-2 underline" onClick={() => void detail.refetch()}>Retry</button>
        </div>;
    }
    const query = new URLSearchParams();
    const safeReturnTo = parseAppDestination(returnTo);
    if (safeReturnTo) query.set('returnTo', safeReturnTo);
    if (authorityMode) query.set('authority_mode', authorityMode);
    return <Link className="theme-focus-ring inline-flex rounded-lg border px-3 py-1.5 text-sm font-medium theme-border" href={`/sessions/${sessionId}?${query.toString()}`}>View lesson</Link>;
}
