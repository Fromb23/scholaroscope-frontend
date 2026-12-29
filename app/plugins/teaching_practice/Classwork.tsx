import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { Task, Notes, Choice, ids, number, value, instant } from './TPControls';
import {
  useClassroom,
  useRegisterBatch,
  useRecords,
  section,
  participantLabel,
  List,
  type Records,
} from './teachingRecords';

function EvaluationFields() {
  const levels = useRecords('rubric');
  const scales = new Map(levels.rows.map((l) => [l.rubric_scale_id, l.rubric_scale__name]));
  const [rubric, setRubric] = useState(false);
  return (
    <>
      {levels.more}
      {!!scales.size && (
        <label>
          <input
            name="rubric"
            type="checkbox"
            checked={rubric}
            onChange={(e) => setRubric(e.target.checked)}
          />{' '}
          Use a rubric
        </label>
      )}
      {rubric ? (
        <Choice
          name="scale"
          label="Rubric"
          options={Array.from(scales, ([value, label]) => ({ value, label }))}
        />
      ) : (
        <Input name="marks" label="Total marks" type="number" min={1} required />
      )}
    </>
  );
}
const evaluation = (f: FormData) =>
  f.has('rubric')
    ? { evaluation_type: 'RUBRIC', rubric_scale: number(f, 'scale') }
    : { evaluation_type: 'NUMERIC', total_marks: number(f, 'marks') };

function Scores({ row }: { row: Records['assessment'] }) {
  const { send, can } = useClassroom();
  const scores = useRecords('scores', row.id);
  const people = useRecords('participants');
  const rubric = row.evaluation_type === 'RUBRIC';
  const levels = useRecords('rubric', undefined, rubric);
  const edit = can('assessment_scores') && row.status === 'ACTIVE';
  const options = levels.rows
    .filter((l) => l.rubric_scale_id === row.rubric_scale_id)
    .map((l) => ({ value: l.id, label: l.label }));
  const scoreMap = new Map(scores.rows.map((r) => [r.student_id, r]));
  const group = useRegisterBatch(people.rows);
  const learners = group.batch.map((person) => {
    const score = scoreMap.get(person.id);
    return { person, score, current: rubric ? score?.rubric_level_id : score?.score };
  });
  return (
    <>
      {group.controls}
      {scores.more}
      {people.more}
      {levels.more}
      {scores.complete &&
        people.complete &&
        (edit ? (
          <Task
            key={group.start}
            label="Save changed scores"
            submit={(f) => {
              const updates = learners.flatMap(({ person, current }) => {
                const raw = value(f, String(person.id));
                if (!raw || (current != null && Number(raw) === Number(current))) return [];
                return [
                  {
                    student_id: person.id,
                    ...(rubric ? { rubric_level_id: Number(raw) } : { score: Number(raw) }),
                  },
                ];
              });
              if (updates.length)
                void send('assessment_scores', { id: row.id, scores: updates }, row.score_revision);
            }}
          >
            {learners.map(({ person, current }) =>
              rubric ? (
                <Choice
                  key={person.id}
                  label={participantLabel(person)}
                  name={String(person.id)}
                  options={options}
                  initial={current ?? ''}
                  optional
                />
              ) : (
                <Input
                  key={person.id}
                  label={participantLabel(person)}
                  name={String(person.id)}
                  type="number"
                  step="any"
                  min={0}
                  max={row.total_marks}
                  defaultValue={current ?? ''}
                  optional
                />
              ),
            )}
          </Task>
        ) : (
          learners.map(({ person, current, score }) => (
            <p key={person.id}>
              {participantLabel(person)} ·{' '}
              {rubric ? options.find((l) => l.value === current)?.label : current} {score?.status}
            </p>
          ))
        ))}
    </>
  );
}

export function Assessments() {
  const { send, can } = useClassroom();
  const list = useRecords('assessment');
  const [open, setOpen] = useState(0);
  return (
    <>
      {can('assessment_create') && (
        <details className={section}>
          <summary>Create formative assessment</summary>
          <Task
            label="Save assessment draft"
            submit={(f) =>
              void send('assessment_create', {
                name: value(f, 'name'),
                governance: 'FORMATIVE',
                assessment_type: 'TEST',
                teacher_defined_objective: value(f, 'objective'),
                assessment_date: value(f, 'date'),
                ...evaluation(f),
              })
            }
          >
            <Input name="name" label="Test name" required />
            <Notes name="objective" label="Learning objective" />
            <Input name="date" label="Test date" type="date" required />
            <EvaluationFields />
          </Task>
        </details>
      )}
      <List more={list.more} empty={!list.rows.length}>
        {list.rows.map((row) => (
          <article key={row.id} className={section}>
            <h4>
              {row.name} · {row.assessment_date} · {row.status}
            </h4>
            {row.status === 'DRAFT' ? (
              can('assessment_activate') && (
                <Button onClick={() => void send('assessment_activate', { id: row.id })}>
                  Activate assessment
                </Button>
              )
            ) : (
              <Button variant="secondary" onClick={() => setOpen(open === row.id ? 0 : row.id)}>
                {row.status === 'ACTIVE' ? 'Score register' : 'View results'}
              </Button>
            )}
            {open === row.id && <Scores key={row.score_revision} row={row} />}
            {row.status === 'ACTIVE' && can('assessment_finalize') && (
              <details>
                <summary>Finalize assessment</summary>
                <Button onClick={() => void send('assessment_finalize', { id: row.id })}>
                  Confirm finalization
                </Button>
              </details>
            )}
          </article>
        ))}
      </List>
    </>
  );
}

function Audience({ people }: { people: Records['participants'][] }) {
  const [explicit, setExplicit] = useState(false);
  return (
    <>
      <Choice
        name="audience"
        label="Audience"
        options={[
          {
            value: 'ALL_ACTIVE_COHORT_LEARNERS',
            label: 'All active learners in this class subject',
          },
          { value: 'EXPLICIT_STUDENTS', label: 'Selected learners' },
        ]}
        onChange={(v) => setExplicit(v === 'EXPLICIT_STUDENTS')}
      />
      {explicit &&
        people.map((p) => (
          <label key={p.id} className="block">
            <input type="checkbox" name="students" value={p.id} /> {participantLabel(p)}
          </label>
        ))}
    </>
  );
}
const audience = (f: FormData) => ({
  recipient_mode: value(f, 'audience'),
  ...(f.has('students') ? { student_ids: ids(f, 'students') } : {}),
});

function Responses({
  row,
  people,
}: {
  row: Records['assignment'];
  people: Records['participants'][];
}) {
  const { send, can } = useClassroom();
  const submissions = useRecords('submission', row.id);
  const rubric = row.evaluation_type === 'RUBRIC';
  const levels = useRecords('rubric', undefined, rubric);
  return (
    <>
      {row.status === 'PUBLISHED' && can('assignment_response') && (
        <Task
          label="Record text response"
          submit={(f) =>
            void send('assignment_response', {
              id: row.id,
              student: number(f, 'student'),
              text_response: value(f, 'text'),
            })
          }
        >
          <Choice
            label="Learner"
            name="student"
            options={people.map((p) => ({ value: p.id, label: participantLabel(p) }))}
          />
          <Notes label="Learner response" name="text" />
        </Task>
      )}
      {levels.more}
      <List more={submissions.more} empty={!submissions.rows.length}>
        {submissions.rows.map((s) => {
          const person = people.find((p) => p.id === s.student_id);
          return (
            <details className={section} key={s.id}>
              <summary>
                {person ? participantLabel(person) : 'Learner ' + s.student_id} · {s.status}
              </summary>
              <p className="whitespace-pre-wrap">{s.text_response}</p>
              {can('assignment_review') && (
                <Task
                  label="Save review"
                  submit={(f) =>
                    void send(
                      'assignment_review',
                      {
                        id: row.id,
                        submission_ids: [s.id],
                        payload: {
                          evaluation_type: row.evaluation_type,
                          ...(rubric
                            ? { rubric_level: number(f, 'level') }
                            : { numeric_score: number(f, 'score') }),
                        },
                      },
                      row.marking_revision,
                    )
                  }
                >
                  {rubric ? (
                    <Choice
                      label="Rubric level"
                      name="level"
                      options={levels.rows
                        .filter((l) => l.rubric_scale_id === row.rubric_scale_id)
                        .map((l) => ({ value: l.id, label: l.label }))}
                    />
                  ) : (
                    <Input
                      label={'Mark out of ' + row.total_marks}
                      name="score"
                      type="number"
                      min={0}
                      max={row.total_marks}
                      step="any"
                      required
                    />
                  )}
                </Task>
              )}
            </details>
          );
        })}
      </List>
    </>
  );
}

export function Assignments() {
  const { can, send } = useClassroom();
  const people = useRecords('participants');
  const list = useRecords('assignment');
  const [open, setOpen] = useState(0);
  const [publish, setPublish] = useState(false);
  return (
    <>
      {people.more}
      {can('assignment_create') && (
        <details className={section}>
          <summary>New individual assignment</summary>
          <Task
            label={publish ? 'Create and publish' : 'Create assignment draft'}
            submit={(f) =>
              void send('assignment_create', {
                title: value(f, 'title'),
                instructions: value(f, 'instructions'),
                delivery_mode: 'INDIVIDUAL',
                ...evaluation(f),
                ...(value(f, 'due') ? { due_at: instant(f, 'due') } : {}),
                ...(publish ? { publish_now: true, ...audience(f) } : {}),
              })
            }
          >
            <Input label="Assignment title" name="title" required />
            <Notes label="Instructions" name="instructions" />
            <Input label="Due (local time)" type="datetime-local" name="due" optional />
            <EvaluationFields />
            {can('assignment_publish') && (
              <label>
                <input
                  type="checkbox"
                  checked={publish}
                  onChange={(e) => setPublish(e.target.checked)}
                />{' '}
                Publish immediately
              </label>
            )}
            {publish && <Audience people={people.rows} />}
          </Task>
        </details>
      )}
      <List more={list.more} empty={!list.rows.length}>
        {list.rows.map((row) => (
          <article key={row.id} className={section}>
            <h4 className="font-semibold">
              {row.title} · {row.status}
            </h4>
            <p>{row.instructions}</p>
            {row.due_at && <p>Due {new Date(row.due_at).toLocaleString()}</p>}
            {row.status === 'DRAFT' && can('assignment_publish') && (
              <Task
                label="Publish assignment"
                submit={(f) => void send('assignment_publish', { id: row.id, ...audience(f) })}
              >
                <Audience people={people.rows} />
              </Task>
            )}
            {['PUBLISHED', 'CLOSED'].includes(row.status) && (
              <Button variant="secondary" onClick={() => setOpen(open === row.id ? 0 : row.id)}>
                Responses and review
              </Button>
            )}
            {open === row.id && (
              <Responses key={row.marking_revision} row={row} people={people.rows} />
            )}
            {row.status === 'PUBLISHED' && can('assignment_close') && (
              <details>
                <summary>Close assignment</summary>
                <Button onClick={() => void send('assignment_close', { id: row.id })}>
                  Confirm closure
                </Button>
              </details>
            )}
          </article>
        ))}
      </List>
    </>
  );
}
