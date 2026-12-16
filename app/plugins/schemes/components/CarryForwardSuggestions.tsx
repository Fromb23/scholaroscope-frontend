'use client';
import { Button } from '@/app/components/ui/Button';
import { useSchemeSuggestions } from '@/app/core/hooks/useSchemes';
import type { SchemeContentSequenceEntry } from '@/app/core/types/schemes';

export function CarryForwardSuggestions({ streamIds, onAccept }: {
  streamIds: number[]; onAccept: (entry: SchemeContentSequenceEntry) => void;
}) {
  const { data = [], isLoading, isError, refetch } = useSchemeSuggestions(streamIds);
  if (!streamIds.length) return <p className="text-sm theme-subtle">Select participating streams to check confirmed learner follow-up. Manual planning remains available.</p>;
  return <section className="space-y-2 rounded border theme-border p-3">
    <h3 className="font-semibold">Bring forward previous work</h3>
    <p className="text-sm theme-subtle">Only previous work you are permitted to read is shown. Choose entries explicitly; catalogue selection remains available independently.</p>
    {isLoading ? <p>Checking confirmed learner gaps for selected streams...</p> : null}
    {isError ? <p>Suggestions could not be loaded. Historical access or suggestions are unavailable. Choose curriculum content below. <Button type="button" onClick={() => void refetch()}>Retry suggestions</Button></p> : null}
    {!isLoading && !isError && !data.length ? <p>No previous scheme found. You can still choose earlier-grade curriculum content. <a className="underline" href="#scheme-catalogue">Choose curriculum content</a></p> : null}
    {data.map((item) => <div key={`${item.cohort_subject_id}-${item.sub_strand_id}-${item.source_entry_id ?? item.follow_up_ids.join('-')}`} className="rounded border theme-border p-3">
      <p>{item.source_scheme_title ? `${item.source_scheme_title} ? ` : ''}{item.source_grade} · {item.title} · {item.cohort_name}</p>
      <p className="text-sm">{item.coverage_state === 'MASTERY_FOLLOW_UP' ? 'Learner mastery follow-up; delivery not inferred' : item.coverage_state === 'TEACHER_CONFIRMED_UNFINISHED' ? 'Teacher-confirmed unfinished' : 'Planned; delivery and coverage unknown'} · {item.affected_learner_count} affected learners</p>
      {item.source_contexts?.length ? <p className="text-xs theme-subtle">Source: {item.source_contexts.join('; ')}</p> : null}
      <p className="text-xs theme-subtle">{item.explanation}</p>
      <Button type="button" onClick={() => onAccept({ entry_id: crypto.randomUUID(), sub_strand_id: item.sub_strand_id,
        source_scheme_id: item.source_scheme_id, source_revision: item.source_revision, source_entry_id: item.source_entry_id,
        coverage_state: item.coverage_state, estimated_lessons: 1, deferred: false,
        stream_ids: [item.cohort_subject_id], follow_up_ids: item.follow_up_ids })}>Add to reviewed sequence</Button>
    </div>)}
  </section>;
}
