import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { AttendanceTable } from '@/app/core/components/sessions/AttendanceTable';
import { SessionStatusBadge } from '@/app/core/components/sessions/SessionStatusBadge';
import type { AttendanceDraft } from '@/app/core/hooks/useAttendanceDraft';
import { Schedule } from './Planning';
import { Task, Choice, Notes, labels, number, value, ids } from './TPControls';
import {
  List,
  participantLabel,
  section,
  useClassroom,
  useRegisterBatch,
  useRecords,
  verifyEnvironment,
  type Records,
} from './teachingRecords';
import { placementTeachingAPI } from './placementApi';
import { useTPRead } from './useTPRead';

type Session = Records['schedule'];
type People = Records['participants'][];
function Register({
  row,
  people,
  existing,
}: {
  row: Session;
  people: People;
  existing: Records['attendance'][];
}) {
  const { send, can } = useClassroom();
  const attendanceByStudent = new Map(existing.map((r) => [r.student_id, r]));
  const records = people.map((person) => {
    const found = attendanceByStudent.get(person.id);
    return {
      id: found?.id ?? person.id,
      session: row.id,
      session_date: row.session_date,
      subject_name: '',
      subject_code: '',
      cohort_name: '',
      student: person.id,
      student_name: person.first_name + ' ' + person.last_name,
      student_admission: person.admission_number,
      status: found?.status ?? null,
      status_display: found?.status ?? '',
      notes: found?.notes ?? '',
      marked_at: '',
      marked_by: null,
    };
  });
  const [draft, setDraft] = useState<AttendanceDraft>(() =>
    Object.fromEntries(records.map((r) => [r.student, { status: r.status ?? '', notes: r.notes }])),
  );
  const changed = records.filter(
    (r) =>
      draft[r.student]?.status &&
      (draft[r.student].status !== r.status || draft[r.student].notes !== r.notes),
  );
  const edit = (id: number, patch: Partial<AttendanceDraft[number]>) =>
    setDraft((old) => ({ ...old, [id]: { ...old[id], ...patch } }));
  return (
    <>
      {changed.length > 0 && <p role="status">{changed.length} unsaved attendance changes</p>}
      <AttendanceTable
        hideLearnerLinks
        records={records}
        draft={draft}
        loading={false}
        saving={false}
        saveError={null}
        readOnly={!can('attendance_save') || row.status !== 'IN_PROGRESS'}
        isComplete={records.every((r) => !!draft[r.student]?.status)}
        unmarkedLearners={records.filter((r) => !draft[r.student]?.status)}
        onDismissError={() => {}}
        onUpdateStatus={(id, status) => edit(id, { status })}
        onUpdateNotes={(id, notes) => edit(id, { notes })}
        onMarkAll={(status) =>
          setDraft((prev) =>
            Object.fromEntries(records.map((r) => [r.student, { ...prev[r.student], status }])),
          )
        }
        onSave={async () => {
          if (!changed.length) return;
          await send(
            'attendance_save',
            {
              id: row.id,
              attendance_records: changed.map((r) => ({
                student_id: r.student,
                ...draft[r.student],
              })),
            },
            row.attendance_revision,
          );
        }}
      />
    </>
  );
}

function Evidence({ row, people }: { row: Session; people: People }) {
  const { send, can, music } = useClassroom();
  const levels = useRecords(
    'rubric',
    undefined,
    can('cbc_evidence') && !!people.length && !!row.taught_outcomes?.length,
  );
  const [rubric, setRubric] = useState(false);
  const options = (row.taught_outcomes ?? [])
    .filter((o) => o.status !== 'NOT_TAUGHT')
    .map((o) => ({ value: o.outcome_id, label: o.code + ' · ' + o.text }));
  const learners = people.map((p) => ({ value: p.id, label: participantLabel(p) }));
  if (!options.length || !people.length)
    return <p>Record attendance and confirm taught outcomes to add evidence.</p>;
  return (
    <>
      {can('cbc_evidence') && (
        <details className={section}>
          <summary>Record CBC evidence</summary>
          {levels.more}
          <Task
            label="Save evidence"
            submit={(f) =>
              void send('cbc_evidence', {
                session_id: row.id,
                student_id: number(f, 'student'),
                learning_outcome_id: number(f, 'outcome'),
                observed_at: value(f, 'date'),
                ...(rubric
                  ? { evaluation_type: 'RUBRIC', rubric_level: number(f, 'level') }
                  : { evaluation_type: 'NUMERIC', numeric_score: number(f, 'score') }),
              })
            }
          >
            <Choice label="Attending learner" name="student" options={learners} />
            <Choice label="Taught outcome" name="outcome" options={options} />
            <Input
              label="Observation date"
              name="date"
              type="date"
              required
              defaultValue={row.session_date}
            />
            {levels.rows.length > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={rubric}
                  onChange={(e) => setRubric(e.target.checked)}
                />{' '}
                Use an available rubric
              </label>
            )}
            {rubric ? (
              <Choice
                label="Rubric level"
                name="level"
                options={levels.rows.map((l) => ({
                  value: l.id,
                  label: l.rubric_scale__name + ' · ' + l.label,
                }))}
              />
            ) : (
              <Input
                label="Numeric score"
                name="score"
                type="number"
                step="any"
                min={0}
                max={100}
                required
              />
            )}
          </Task>
        </details>
      )}
      {can('practical_evidence') &&
        music &&
        row.session_type === 'PRACTICAL' &&
        row.status === 'IN_PROGRESS' && (
          <details className={section}>
            <summary>Music performance observation</summary>
            <Task
              label="Record practical evidence"
              submit={(f) =>
                void send('practical_evidence', {
                  session_id: row.id,
                  learner_id: number(f, 'learner'),
                  evidence_type: 'TEACHER_OBSERVATION',
                  outcome_ids: ids(f, 'link'),
                  notes: value(f, 'notes'),
                })
              }
            >
              <Choice label="Performer" name="learner" options={learners} />
              {options.map((o) => (
                <label className="block" key={o.value}>
                  <input type="checkbox" value={o.value} name="link" /> {o.label}
                </label>
              ))}
              <Notes name="notes" label="Teacher observation" />
            </Task>
          </details>
        )}
    </>
  );
}

function Delivery({ row }: { row: Session }) {
  const { can, send } = useClassroom();
  const lesson = useRecords('lesson', row.id);
  const reflections = useRecords('reflection', row.id);
  const attendance = useRecords('attendance', row.id);
  const people = useRecords('participants');
  const group = useRegisterBatch(people.rows);
  const started = row.status === 'IN_PROGRESS';
  const planned = lesson.rows[0]?.planned_outcomes ?? [];
  const present = new Set(
    attendance.rows.filter((a) => ['PRESENT', 'LATE'].includes(a.status)).map((a) => a.student_id),
  );
  return (
    <>
      <h5 className="font-semibold">{lesson.rows[0]?.title}</h5>
      {lesson.more}
      {people.more}
      {attendance.more}
      {people.complete && attendance.complete && (
        <>
          {group.controls}
          <Register
            key={row.attendance_revision + ':' + group.start}
            row={row}
            people={group.batch}
            existing={attendance.rows}
          />
          {started && planned.length > 0 && can('session_outcomes') && (
            <Task
              label="Confirm taught outcomes"
              submit={(f) =>
                void send('session_outcomes', {
                  id: row.id,
                  outcomes: planned.map(({ outcome_id }) => ({
                    outcome_id,
                    status: value(f, String(outcome_id)),
                  })),
                })
              }
            >
              {planned.map((o) => (
                <Choice
                  key={o.outcome_id}
                  label={o.text}
                  name={String(o.outcome_id)}
                  initial={row.taught_outcomes?.find((t) => t.outcome_id === o.outcome_id)?.status}
                  options={labels(['TAUGHT', 'PARTIALLY_TAUGHT', 'NOT_TAUGHT'])}
                />
              ))}
            </Task>
          )}
          <Evidence row={row} people={people.rows.filter((p) => present.has(p.id))} />
        </>
      )}
      {reflections.more}
      {reflections.complete && started && can('session_reflection') ? (
        <Task
          key={row.reflection_revision}
          label="Save reflection"
          submit={(f) =>
            void send(
              'session_reflection',
              { id: row.id, reflection: value(f, 'reflection') },
              row.reflection_revision,
            )
          }
        >
          <Notes
            name="reflection"
            label="Manual reflection"
            initial={reflections.rows.at(-1)?.reflection_text}
          />
        </Task>
      ) : (
        reflections.rows.map((r) => <p key={r.id}>{r.reflection_text}</p>)
      )}
      {started && can('session_complete') && (
        <Button onClick={() => void send('session_complete', { id: row.id })}>
          Complete session
        </Button>
      )}
    </>
  );
}

export function Sessions() {
  const { send, can } = useClassroom();
  const sessions = useRecords('schedule');
  const [open, setOpen] = useState(0);
  return (
    <List empty={!sessions.rows.length} more={sessions.more}>
      {sessions.rows.map((row) => (
        <article key={row.id} className={section}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {row.session_date} · {row.start_time} – {row.end_time} · {row.session_type}
            </span>
            {['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(row.status) ? (
              <SessionStatusBadge session={row} currentMinutes={0} />
            ) : (
              row.status
            )}
          </div>
          {row.status === 'SCHEDULED' && (
            <>
              {can('session_start') && (
                <Button onClick={() => void send('session_start', { id: row.id })}>
                  Start session
                </Button>
              )}
              {can('session_reschedule') && (
                <details>
                  <summary>Change session time</summary>
                  <Schedule id={row.id} reschedule />
                </details>
              )}
              {can('session_cancel') && (
                <details>
                  <summary>Cancel session</summary>
                  <Task
                    label="Confirm cancellation"
                    danger
                    submit={(f) =>
                      void send('session_cancel', { id: row.id, reason: value(f, 'reason') })
                    }
                  >
                    <Input label="Cancellation reason" name="reason" required />
                  </Task>
                </details>
              )}
            </>
          )}
          {['IN_PROGRESS', 'COMPLETED'].includes(row.status) && (
            <>
              <Button variant="secondary" onClick={() => setOpen(open === row.id ? 0 : row.id)}>
                Attendance and delivery
              </Button>
              {open === row.id && <Delivery row={row} />}
            </>
          )}
        </article>
      ))}
    </List>
  );
}

export function Progress() {
  const { context, music } = useClassroom();
  const practical = useRecords('practical_evidence', undefined, music);
  const coverage = useTPRead([context, 'coverage'], async () =>
    verifyEnvironment(context, await placementTeachingAPI.coverage(context)),
  );
  const learners = useRecords('participants');
  const outcomes = useRecords('outcome');
  const progress = useRecords('progress');
  const evidence = useRecords('evidence');
  const levels = useRecords('rubric');
  const learner = (id: number) => {
    const p = learners.rows.find((p) => p.id === id);
    return p ? participantLabel(p) : 'Learner ' + id;
  };
  const outcome = (id: number) =>
    outcomes.rows.find((o) => o.id === id)?.description ?? 'Outcome ' + id;
  const counts = coverage.data?.evidence_coverage;
  return (
    <>
      {coverage.error && <AppErrorBanner error={coverage.error} onAction={coverage.reload} />}
      {counts && (
        <p className="font-semibold">
          Class coverage · {counts.covered} of {counts.total} outcomes ({counts.percent}%)
        </p>
      )}
      {learners.more}
      {levels.more}
      <details>
        <summary>Curriculum catalogue</summary>
        {outcomes.rows.map((o) => (
          <p key={o.id}>
            {o.sub_strand__strand__name} · {o.sub_strand__name} · {o.code} · {o.description}
          </p>
        ))}
      </details>
      {outcomes.more}
      <h4>Learner outcome progress</h4>
      <List more={progress.more} empty={!progress.rows.length}>
        {progress.rows.map((r) => (
          <p key={r.id}>
            {learner(r.student_id)} · {outcome(r.learning_outcome_id)} · {r.mastery_level} (
            {r.evidence_count})
          </p>
        ))}
      </List>
      {music && (
        <>
          <h4>Music practical evidence</h4>
          <List more={practical.more} empty={!practical.rows.length}>
            {practical.rows.map((r) => (
              <p key={r.id}>
                {learner(r.student_id)} · {r.evidence_type} · {r.status} · {r.notes}
              </p>
            ))}
          </List>
        </>
      )}
      <h4>Recorded evidence</h4>
      <List more={evidence.more} empty={!evidence.rows.length}>
        {evidence.rows.map((r) => (
          <p key={r.id}>
            {learner(r.student_id)} · {outcome(r.learning_outcome_id)} ·{' '}
            {r.numeric_score ??
              levels.rows.find((l) => l.id === r.rubric_level)?.label ??
              'Rubric evidence'}
          </p>
        ))}
      </List>
    </>
  );
}
