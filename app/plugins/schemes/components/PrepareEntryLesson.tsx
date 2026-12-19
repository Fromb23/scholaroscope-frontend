'use client';
import Link from 'next/link';
import { parseAppDestination } from '@/app/core/auth/navigation';
import type { SchemeOfWork, SchemeEntry, SchemeApplication } from '@/app/core/types/schemes';

export function PrepareEntryLesson({
  entry,
  application,
  returnTo,
  readOnly = false,
}: {
  scheme: SchemeOfWork;
  entry: SchemeEntry;
  application?: SchemeApplication;
  returnTo?: string;
  readOnly?: boolean;
}) {
  if (!application)
    return <p className="text-sm theme-muted">Select a class above to prepare this lesson.</p>;
  if (!entry.preparation)
    return (
      <p role="status" className="text-sm theme-muted">
        Lesson preparation is not available. Refresh the scheme.
      </p>
    );
  if (entry.preparation.state === 'ambiguous')
    return (
      <p role="alert" className="text-sm theme-muted">
        Historical lesson links need review before preparation can continue.
      </p>
    );
  const plan = entry.preparation.lesson_plan;
  if (readOnly && !plan) return null;
  const safeReturn = parseAppDestination(returnTo) ?? `/schemes/${entry.scheme}`;
  const destination = new URL(safeReturn, 'https://workspace.invalid');
  destination.searchParams.set('application', String(application.id));
  destination.searchParams.set('week', String(entry.week));
  destination.searchParams.set('entry', String(entry.id));
  const query = new URLSearchParams({
    returnTo: `${destination.pathname}${destination.search}${destination.hash}`,
  });
  if (!plan) {
    query.set('scheme_entry', String(entry.id));
    query.set('scheme_application', String(application.id));
    query.set('cohort_subject', String(application.cohort_subject));
  }
  return (
    <div className="space-y-1">
      <Link
        className="text-sm font-medium theme-link"
        href={`${plan ? `/lesson-plans/${plan.id}` : '/lesson-plans/new'}?${query}`}
      >
        {plan
          ? readOnly || entry.preparation.state === 'linked_session' ? 'View lesson' : entry.stream_coverage?.some(
              (row) =>
                row.cohort_subject_id === application.cohort_subject &&
                (row.delivery_state
                  ? row.delivery_state === 'delivered'
                  : row.TAUGHT > 0 && row.NOT_CONFIRMED === 0 &&
                    row.PARTIALLY_TAUGHT === 0 && row.NOT_TAUGHT === 0),
            )
            ? 'View completed lesson'
            : plan.status === 'DRAFT'
              ? 'Continue preparation'
              : 'View lesson'
          : entry.curriculum_metadata?.flexible ? 'Assign content' : 'Prepare lesson'}
      </Link>
      {entry.preparation.previous_preparations?.length ? (
        <details className="text-sm theme-muted">
          <summary>Previous preparation and teaching</summary>
          <p>These lessons belong to a previous class application. They do not record new delivery.</p>
          {entry.preparation.previous_preparations.map((previous) => (
            <Link key={`${previous.application}:${previous.id}`} className="block theme-link"
              href={`/lesson-plans/${previous.id}?${new URLSearchParams({ returnTo: `${destination.pathname}${destination.search}${destination.hash}` })}`}>{previous.title}</Link>
          ))}
        </details>
      ) : null}
    </div>
  );
}
