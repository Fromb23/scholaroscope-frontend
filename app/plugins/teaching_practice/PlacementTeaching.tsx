'use client';

import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Select } from '@/app/components/ui/Select';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { SessionStatusBadge } from '@/app/core/components/sessions/SessionStatusBadge';
import { placementTeachingAPI, type PlacementSnapshot, type TeachingContext } from './placementApi';
import { useTPRead } from './useTPRead';

export type Classroom = TeachingContext & {
  periodId: number;
  enrollmentId: number;
  environmentId: number;
};

export function classChoices({ resources: r }: PlacementSnapshot) {
  return (r.class_subject ?? []).flatMap((row) => {
    const cohort = r.cohort?.find((item) => item.id === row.cohort_id);
    const subject = r.subject?.find((item) => item.id === row.subject_id);
    if (!cohort || !subject) return [];
    const terms = (r.term ?? [])
      .filter(
        (term) =>
          term.academic_year_id === cohort.academic_year_id && term.calendar_setup_completed_at,
      )
      .map((term) => ({
        value: Number(term.id),
        label: term.name + ' · ' + term.start_date + ' – ' + term.end_date,
      }));
    return [
      {
        value: Number(row.id),
        label: [cohort.name, cohort.stream, subject.name].filter(Boolean).join(' · '),
        terms,
      },
    ];
  });
}

export function verifyEnvironment<T extends { environment_id: number }>(
  context: Classroom,
  value: T,
) {
  if (value.environment_id !== context.environmentId) throw new Error('Placement changed');
  return value;
}

type SessionRow = { id: number; session_type: string; session_date: string; status: string };

function Sessions({ context }: { context: Classroom }) {
  const [after, setAfter] = useState(0);
  const page = useTPRead([context, 'session', after], async () =>
    verifyEnvironment(
      context,
      await placementTeachingAPI.read<SessionRow>(context, 'session', after),
    ),
  );
  if (page.error) return <AppErrorBanner error={page.error} onAction={page.reload} />;
  if (!page.data) return <p role="status">Loading sessions…</p>;
  return (
    <div className="space-y-2">
      <h4 className="font-semibold">Classroom sessions</h4>
      {!page.data.results.length && <p>No sessions scheduled for this class and term.</p>}
      {page.data.results.map((row) => (
        <div
          key={row.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
        >
          <span>
            {row.session_date} · {row.session_type}
          </span>
          {row.status === 'CANCELLED' ? (
            'Cancelled'
          ) : (
            <SessionStatusBadge session={row} currentMinutes={0} />
          )}
        </div>
      ))}
      {after > 0 && (
        <Button variant="secondary" onClick={() => setAfter(0)}>
          First sessions
        </Button>
      )}
      {page.data.next_after && (
        <Button onClick={() => setAfter(page.data!.next_after!)}>Next sessions</Button>
      )}
    </div>
  );
}

function TeachingWorkspace({ context }: { context: Classroom }) {
  const access = useTPRead([context, 'capabilities'], async () =>
    verifyEnvironment(context, await placementTeachingAPI.capabilities(context)),
  );
  if (access.error) return <AppErrorBanner error={access.error} onAction={access.reload} />;
  if (!access.data) return <p role="status">Checking teaching access…</p>;
  if (!access.data.commands.length) return <p>No teaching operations available.</p>;
  return (
    <>
      <Sessions context={context} />
      <details>
        <summary>Placement restrictions</summary>
        <ul className="list-disc pl-5">
          {Object.entries(access.data.restricted).map(([key, reason]) => (
            <li key={key}>
              {key.replaceAll('_', ' ')} · {reason}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

export default function PlacementTeaching({
  snapshot,
  enrollmentId,
  periodId,
}: {
  snapshot: PlacementSnapshot;
  enrollmentId: number;
  periodId: number;
}) {
  const choices = classChoices(snapshot);
  const [subject, setSubject] = useState(0);
  const [term, setTerm] = useState(0);
  const selected = choices.find((row) => row.value === subject);
  const context = {
    placementId: snapshot.placement_id,
    environmentId: snapshot.environment_id,
    enrollmentId,
    periodId,
    classSubjectId: subject,
    termId: term,
  };
  return (
    <section className="space-y-4 border-t pt-4">
      <h3 className="text-lg font-semibold">Teach at {snapshot.school_name}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Class subject"
          value={subject}
          options={[{ value: 0, label: 'Select class subject' }, ...choices]}
          onChange={(e) => {
            setSubject(Number(e.target.value));
            setTerm(0);
          }}
        />
        <Select
          label="School term"
          disabled={!selected}
          value={term}
          options={[{ value: 0, label: 'Select configured term' }, ...(selected?.terms ?? [])]}
          onChange={(e) => setTerm(Number(e.target.value))}
        />
      </div>
      {selected?.terms.some((row) => row.value === term) && (
        <TeachingWorkspace key={JSON.stringify(context)} context={context} />
      )}
    </section>
  );
}
