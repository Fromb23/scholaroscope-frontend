import { useState } from 'react';
import { Choice, Task, Notes, value } from './TPControls';
import { artifactNames } from './PlacementEvidence';
import { List, section, useClassroom, useRecords, type Records } from './teachingRecords';
import { useProfessionalCommand } from './useSupervision';
import type { Artifact, ArtifactKind } from './supervisionApi';

const source = {
  scheme: 'portfolio_scheme',
  scheme_application: 'scheme_application',
  scheme_entry: 'portfolio_entry',
  lesson: 'lesson',
  session: 'schedule',
  reflection: 'reflection',
  assignment: 'assignment',
  assessment: 'assessment',
} as const;

function describe(row: Records[(typeof source)[ArtifactKind]]) {
  if ('name' in row) return row.name;
  if ('title' in row) return row.title;
  if ('session_date' in row)
    return [row.session_date, row.start_time, row.session_type, row.status].join(' · ');
  if ('reflection_text' in row) return row.reflection_text;
  if ('lesson_learning_outcomes' in row)
    return (
      'Week ' +
      row.week__week_number +
      ' · Lesson ' +
      row.lesson +
      ' · ' +
      row.lesson_learning_outcomes
    );
  return 'Scheme ' + row.scheme_id + ' · ' + row.status;
}

export function Portfolio() {
  const { context: c } = useClassroom();
  const [kind, setKind] = useState<ArtifactKind>('lesson');
  const [selected, setSelected] = useState<Array<{ artifact: Artifact; label: string }>>([]);
  const records = useRecords(source[kind]);
  const write = useProfessionalCommand(
    { view: 'self', period: c.periodId, enrollment: c.enrollmentId, placement: c.placementId },
    [c.environmentId, c.classSubjectId, c.termId].join(':'),
  );
  return (
    <div className={section}>
      <p>
        Choose 1–50 teaching records for this class and term. Each submission creates an immutable
        version. To correct a submission, select the complete set again.
      </p>
      {write.status}
      <fieldset className="space-y-3" disabled={write.disabled}>
        <Choice
          label="Artifact type"
          name="kind"
          initial={kind}
          options={Object.entries(artifactNames).map(([value, label]) => ({ value, label }))}
          onChange={(v) => {
            if (v) setKind(v as ArtifactKind);
          }}
        />
        <List more={records.more} empty={!records.rows.length}>
          {records.rows.map((r) => {
            const label = artifactNames[kind] + ' ' + r.id + ' · ' + describe(r);
            const checked = selected.some(
              (s) => s.artifact.kind === kind && s.artifact.id === r.id,
            );
            return (
              <label className="block" key={r.id}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={selected.length === 50 && !checked}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [
                            ...selected,
                            {
                              label,
                              artifact: {
                                kind,
                                id: r.id,
                                class_subject_id: c.classSubjectId,
                                term_id: c.termId,
                              },
                            },
                          ]
                        : selected.filter(
                            (s) => s.artifact.kind !== kind || s.artifact.id !== r.id,
                          ),
                    )
                  }
                />{' '}
                {label}
              </label>
            );
          })}
        </List>
        <h4>Selected · {selected.length} / 50</h4>
        {selected.map((s) => (
          <p key={s.label}>{s.label}</p>
        ))}
        <Task
          label="Submit new portfolio version"
          disabled={!selected.length}
          submit={async (f) => {
            if (
              await write.send('portfolios', {
                artifacts: selected.map((s) => s.artifact),
                content: value(f, 'content'),
              })
            )
              setSelected([]);
          }}
        >
          <Notes label="Commentary" name="content" optional />
        </Task>
      </fieldset>
    </div>
  );
}
