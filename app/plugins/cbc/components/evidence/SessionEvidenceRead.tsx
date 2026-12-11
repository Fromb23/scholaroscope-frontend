'use client';

import { useSessionEvidenceRead } from '@/app/plugins/cbc/hooks/useCBC';
import { Card } from '@/app/components/ui/Card';
import { Button } from '@/app/components/ui/Button';

export function SessionEvidenceRead({ sessionId }: { sessionId: number; completed: boolean }) {
  const { data, isPending, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useSessionEvidenceRead(sessionId);
  const records = data?.pages.flatMap(page => page.results) ?? [];
  const count = data?.pages[0]?.count;
  const denied = (error as { response?: { status?: number } } | null)?.response?.status === 403;
  return (
    <Card>
      <h2 className="font-semibold theme-text">Recorded evidence</h2>
      {isPending ? <p className="text-sm theme-muted">Loading recorded evidence…</p>
        : isError && !data ? <div role="alert"><p>{denied ? 'You do not have access to this lesson’s recorded evidence.' : 'Recorded evidence could not be loaded.'}</p>
          {!denied ? <Button size="sm" variant="secondary" onClick={() => void refetch()}>Retry</Button> : null}</div>
        : count === 0 ? <p className="text-sm theme-muted">No evidence recorded for this lesson.</p>
        : <details className="mt-2">
          <summary className="cursor-pointer text-sm font-medium">View recorded evidence ({count} evidence records)</summary>
          <p className="my-3 text-sm theme-muted">Teacher-recorded learner performance. Curriculum coverage and AI outcome attribution are separate.</p>
          <ul className="divide-y theme-border">
            {records.map(record => <li key={record.id} className="py-3 text-sm space-y-1">
              <p className="font-medium theme-text">{record.student_name}</p>
              <p>{record.learning_outcome_code}: {record.learning_outcome_description}</p>
              <p>{record.evaluation_type_display}: {record.rubric_level_label ?? record.numeric_score ?? record.narrative}</p>
              {record.narrative && (record.rubric_level_label || record.numeric_score !== null) ? <p>{record.narrative}</p> : null}
              <p className="theme-muted">Observed {record.observed_at}</p>
            </li>)}
          </ul>
          {isFetchNextPageError ? <p role="alert">{denied ? 'You do not have access to more recorded evidence.' : 'More recorded evidence could not be loaded. Try again.'}</p> : null}
          {hasNextPage && !denied ? <Button size="sm" variant="secondary" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
            {isFetchingNextPage ? 'Loading more evidence...' : isFetchNextPageError ? 'Retry loading more' : 'Load more'}
          </Button> : null}
        </details>}
    </Card>
  );
}
