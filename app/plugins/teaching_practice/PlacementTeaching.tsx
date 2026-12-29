'use client';

import { Portfolio } from './Portfolio';
import { useTPPermissions } from './useSupervision';
import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Select } from '@/app/components/ui/Select';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { ClassroomContext, useClassroomCommands, verifyEnvironment } from './teachingRecords';
import { Schemes, Lessons } from './Planning';
import { Sessions, Progress } from './Delivery';
import { Assessments, Assignments } from './Classwork';
import type { TeachingAction } from './placementApi';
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
        music: subject.code === 'MUSIC',
        label: [cohort.name, cohort.stream, subject.name].filter(Boolean).join(' · '),
        terms,
      },
    ];
  });
}

const features = {
  Sessions: Sessions,
  Schemes: Schemes,
  Lessons: Lessons,
  Assessments: Assessments,
  Assignments: Assignments,
  'CBC progress': Progress,
  Portfolio,
};

function ClassroomTools({
  context,
  commands,
  music,
}: {
  context: Classroom;
  commands: TeachingAction[];
  music: boolean;
}) {
  const [tab, setTab] = useState<keyof typeof features>('Sessions');
  const tools = useClassroomCommands(context, commands, music);
  const rights = useTPPermissions();
  const Feature = features[tab];
  return (
    <ClassroomContext.Provider value={tools}>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(features) as Array<keyof typeof features>)
          .filter((key) => key !== 'Portfolio' || rights.portfolio)
          .map((label) => (
            <Button
              key={label}
              size="sm"
              aria-pressed={label === tab}
              variant={tab === label ? 'primary' : 'secondary'}
              onClick={() => setTab(label)}
            >
              {label}
            </Button>
          ))}
      </div>
      {tools.status}
      <fieldset disabled={tools.disabled} className="min-w-0 space-y-4">
        <h4 className="text-lg font-semibold">{tab}</h4>
        {(tab !== 'Portfolio' || rights.portfolio) && <Feature />}
        {tools.can('school_year_select') && (
          <details>
            <summary>School year settings</summary>
            <Button variant="secondary" onClick={() => void tools.send('school_year_select', {})}>
              Set this class’s school year as current
            </Button>
          </details>
        )}
      </fieldset>
    </ClassroomContext.Provider>
  );
}

function TeachingWorkspace({ context, music }: { context: Classroom; music: boolean }) {
  const access = useTPRead([context, 'capabilities'], async () =>
    verifyEnvironment(context, await placementTeachingAPI.capabilities(context)),
  );
  if (access.error) return <AppErrorBanner error={access.error} onAction={access.reload} />;
  if (!access.data) return <p role="status">Checking teaching access…</p>;
  if (!access.data.commands.length) return <p>No teaching operations available.</p>;
  return (
    <>
      <ClassroomTools context={context} commands={access.data.commands} music={music} />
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
      <div><h3 className="text-xl font-semibold">Teach at {snapshot.school_name}</h3><p className="text-sm theme-text-muted">Select a class subject and configured term to open its teaching tools.</p></div>
      {!choices.length && <p className="theme-warning-surface rounded-lg p-3 text-sm">No class subjects are available in this placement. Review the placement configuration.</p>}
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
        <TeachingWorkspace key={JSON.stringify(context)} context={context} music={selected.music} />
      )}
      {selected && !selected.terms.length && <p className="theme-warning-surface rounded-lg p-3 text-sm">This class subject has no configured school term yet.</p>}
    </section>
  );
}
