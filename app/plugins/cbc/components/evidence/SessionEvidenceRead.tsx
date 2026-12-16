'use client';

import Link from 'next/link';
import { useSessionSummary } from '@/app/plugins/cbc/hooks/useCBC';
import { Card } from '@/app/components/ui/Card';
import { Button } from '@/app/components/ui/Button';

export function SessionEvidenceRead({ sessionId }: { sessionId: number; completed: boolean }) {
  const { data, isPending, isError, error, refetch } = useSessionSummary(sessionId);
  const count = data?.evidence.total_records;
  const denied = (error as { response?: { status?: number } } | null)?.response?.status === 403;
  return (
    <Card>
      <h2 className="font-semibold theme-text">Recorded evidence</h2>
      {isPending ? <p className="text-sm theme-muted">Loading recorded evidence…</p>
        : isError ? <div role="alert"><p>{denied ? 'You do not have access to this lesson’s recorded evidence.' : 'Recorded evidence could not be loaded.'}</p>
          {!denied ? <Button size="sm" variant="secondary" onClick={() => void refetch()}>Retry</Button> : null}</div>
        : count === 0 ? <p className="text-sm theme-muted">No evidence recorded for this lesson.</p>
        : <p className="text-sm theme-muted">{count} observation records</p>}
      {!isPending && !isError ? <Link className="theme-link theme-focus-ring text-sm" href={`/cbc/teaching/sessions/${sessionId}/outcomes?returnTo=${encodeURIComponent('/sessions/' + sessionId)}`}>View recorded evidence</Link> : null}
    </Card>
  );
}
