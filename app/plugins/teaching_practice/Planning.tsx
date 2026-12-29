import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { Choice, Notes, Task, number, value, ids, type Fields } from './TPControls';
import {
  List,
  section,
  useClassroom,
  useRecords,
  type Records,
  type Outcome,
} from './teachingRecords';
import type { TeachingReceipt } from './placementApi';

export const canonical = (row: Outcome) => ({
  plugin: 'cbc',
  outcome_id: row.id,
  code: row.code,
  text: row.description,
  strand: row.sub_strand__strand__name,
  sub_strand: row.sub_strand__name,
});

function Plan() {
  const { send, can } = useClassroom();
  const catalogue = useRecords('outcome');
  const [preview, setPreview] = useState<{ plan: TeachingReceipt; data: Fields }>();
  const topics = Array.from(new Map(catalogue.rows.map((o) => [o.sub_strand_id, o])).values()).sort(
    (a, b) =>
      a.sub_strand__strand__sequence - b.sub_strand__strand__sequence ||
      a.sub_strand__sequence - b.sub_strand__sequence,
  );
  const options = topics.map((o) => ({
    value: o.sub_strand_id,
    label: o.sub_strand__strand__name + ' · ' + o.sub_strand__name,
  }));
  async function plan(f: FormData) {
    const start = topics.find((o) => o.sub_strand_id === number(f, 'start'));
    const end = topics.find((o) => o.sub_strand_id === number(f, 'end'));
    if (!start || !end) return;
    const curriculum_range = {
      start_strand_id: start.sub_strand__strand_id,
      start_substrand_id: start.sub_strand_id,
      end_strand_id: end.sub_strand__strand_id,
      end_substrand_id: end.sub_strand_id,
    };
    const data = {
      title: value(f, 'title'),
      lessons_per_week: number(f, 'weekly'),
      lesson_duration_minutes: number(f, 'minutes'),
    };
    const result = await send('scheme_plan', { ...data, curriculum_range });
    if (result?.acceptance)
      setPreview({
        plan: result,
        data: {
          ...data,
          curriculum_range: { ...curriculum_range, accepted_plan: result.acceptance },
        },
      });
  }
  return (
    <div className={section}>
      <h4 className="font-semibold">Manual scheme of work</h4>
      <div onChange={() => setPreview(undefined)}>
        <Task label="Preview pacing" submit={plan}>
          <Input label="Scheme title" name="title" required />
          <Choice name="start" label="First sub-strand" options={options} />
          <Choice name="end" label="Last sub-strand" options={options} />
          <Input
            label="Lessons per week"
            name="weekly"
            type="number"
            min={1}
            max={10}
            defaultValue={1}
            required
          />
          <Input
            label="Minutes per lesson"
            name="minutes"
            type="number"
            min={20}
            max={120}
            defaultValue={40}
            required
          />
        </Task>
      </div>
      {catalogue.more}
      {preview && (
        <div className="space-y-2">
          <p>
            {preview.plan.planned_use} of {preview.plan.capacity} lesson slots planned
          </p>
          <ol className="max-h-64 list-decimal overflow-y-auto pl-6">
            {preview.plan.progression?.map((p, i) => (
              <li key={i}>
                {p.topic} · {p.focus}
              </li>
            ))}
          </ol>
          {preview.plan.carry_forward?.map((p, i) => (
            <p key={i}>
              Deferred · {p.topic} ({p.lessons} lessons)
            </p>
          ))}
          {can('scheme_create') && (
            <Button
              onClick={async () => {
                if (await send('scheme_create', preview.data)) setPreview(undefined);
              }}
            >
              Accept pacing and create scheme
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const entryFields = [
  'learning_experiences',
  'key_inquiry_questions',
  'learning_resources',
  'assessment_methods',
] as const;
function Entries({ scheme }: { scheme: Records['scheme'] }) {
  const entries = useRecords('entry_detail', scheme.id);
  const { send, can } = useClassroom();
  return (
    <List empty={!entries.rows.length} more={entries.more}>
      {entries.rows.map((e) => (
        <details key={e.id + ':' + scheme.revision}>
          <summary>
            Week {e.week__week_number} · Lesson {e.lesson}
          </summary>
          <p>{e.lesson_learning_outcomes}</p>
          {can('scheme_entry_update') && !scheme.archived_at ? (
            <Task
              label="Save entry"
              submit={(f) =>
                void send(
                  'scheme_entry_update',
                  { id: e.id, ...Object.fromEntries(entryFields.map((k) => [k, value(f, k)])) },
                  scheme.revision,
                )
              }
            >
              {entryFields.map((k) => (
                <Notes key={k} label={k.replaceAll('_', ' ')} name={k} initial={e[k]} optional />
              ))}
            </Task>
          ) : (
            entryFields.map((k) => <p key={k}>{e[k]}</p>)
          )}
        </details>
      ))}
    </List>
  );
}

export function Schemes() {
  const { can, send, context } = useClassroom();
  const schemes = useRecords('scheme');
  const apps = useRecords('scheme_application');
  const [open, setOpen] = useState(0);
  return (
    <>
      {can('scheme_plan') && <Plan />}
      <p>
        Owned schemes are available across placement classes. Apply a compatible scheme to the
        selected class.
      </p>
      {apps.more}
      <List more={schemes.more} empty={!schemes.rows.length}>
        {schemes.rows.map((s) => {
          const applied = apps.rows.some((a) => a.scheme_id === s.id && a.status === 'ACTIVE');
          const lifecycle = (transition: string) =>
            void send('scheme_lifecycle', { id: s.id, transition }, s.revision);
          return (
            <article className={section} key={s.id}>
              <h4 className="font-semibold">
                {s.title} · Revision {s.revision}
              </h4>
              <p>
                {s.archived_at ? 'Archived' : s.status}
                {applied ? ' · Applied to this class' : ''}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setOpen(open === s.id ? 0 : s.id)}>
                  Scheme entries
                </Button>
                {can('scheme_apply') && !s.archived_at && !applied && apps.complete && (
                  <Button
                    onClick={() =>
                      void send('scheme_apply', {
                        id: s.id,
                        class_subject_ids: [context.classSubjectId],
                      })
                    }
                  >
                    Apply to this class
                  </Button>
                )}
                {can('scheme_lifecycle') && (
                  <Button
                    variant="secondary"
                    onClick={() => lifecycle(s.archived_at ? 'unarchive' : 'archive')}
                  >
                    {s.archived_at ? 'Restore scheme' : 'Archive scheme'}
                  </Button>
                )}
              </div>
              {can('scheme_lifecycle') && (
                <details>
                  <summary>Delete scheme</summary>
                  <Task label="Confirm deletion" danger submit={() => lifecycle('delete')}>
                    <label>
                      <input type="checkbox" required /> Delete this scheme if no retained work
                      prevents deletion
                    </label>
                  </Task>
                </details>
              )}
              {open === s.id && <Entries scheme={s} />}
            </article>
          );
        })}
      </List>
    </>
  );
}

function Prepare({ scheme, application }: { scheme: Records['scheme']; application: number }) {
  const entries = useRecords('entry_detail', scheme.id);
  const outcomes = useRecords('outcome');
  const [entry, setEntry] = useState(0);
  const selected = entries.rows.find((e) => e.id === entry);
  const { send } = useClassroom();
  const candidates = outcomes.rows.filter((o) =>
    selected?.curriculum_metadata?.outcome_ids?.includes(o.id),
  );
  return (
    <>
      <Choice
        name="entry"
        label="Scheme entry"
        options={entries.rows
          .filter((e) => e.curriculum_metadata?.outcome_ids?.length)
          .map((e) => ({
            value: e.id,
            label:
              'Week ' +
              e.week__week_number +
              ' · Lesson ' +
              e.lesson +
              ' · ' +
              e.lesson_learning_outcomes,
          }))}
        onChange={(id) => setEntry(Number(id))}
      />
      {entries.more}
      {outcomes.more}
      {selected && (
        <Task
          key={entry}
          label="Create lesson draft"
          disabled={!candidates.length}
          submit={(f) =>
            void send('lesson_create', {
              title: value(f, 'title'),
              scheme_entry: entry,
              scheme_application: application,
              scheme_revision: scheme.revision,
              planned_outcomes: candidates
                .filter((o) => ids(f, 'outcome').includes(o.id))
                .map(canonical),
              reference_pages: [
                {
                  resource_title: value(f, 'book'),
                  page_start: number(f, 'first'),
                  page_end: number(f, 'last'),
                  topic_label: value(f, 'topic'),
                },
              ],
            })
          }
        >
          <Input label="Lesson title" name="title" required />
          <fieldset>
            <legend>Planned outcomes · select at least one</legend>
            {candidates.map((o) => (
              <label className="block" key={o.id}>
                <input type="checkbox" name="outcome" value={o.id} /> {o.code} · {o.description}
              </label>
            ))}
          </fieldset>
          <Input label="Book or resource" name="book" required />
          <Input
            label="Topic"
            name="topic"
            defaultValue={candidates[0]?.sub_strand__name}
            required
          />
          <Input label="First page" name="first" type="number" min={1} required />
          <Input label="Last page" name="last" type="number" min={1} required />
        </Task>
      )}
    </>
  );
}

export function Schedule({ id, reschedule = false }: { id: number; reschedule?: boolean }) {
  const { music, send } = useClassroom();
  const [practical, setPractical] = useState(false);
  return (
    <Task
      label={reschedule ? 'Reschedule session' : 'Schedule session'}
      submit={(f) =>
        void send(reschedule ? 'session_reschedule' : 'lesson_schedule', {
          id,
          session_date: value(f, 'day'),
          start_time: value(f, 'start'),
          end_time: value(f, 'end'),
          ...(reschedule
            ? { reason: value(f, 'reason') }
            : practical
              ? {
                  session_type: 'PRACTICAL',
                  practical_context: { family: 'MUSIC', task_title: value(f, 'task') },
                }
              : {}),
        })
      }
    >
      <Input label="Session date" name="day" type="date" required />
      <Input label="Start time" name="start" type="time" required />
      <Input label="End time" name="end" type="time" required />
      {reschedule ? (
        <Input label="Reason for change" name="reason" required />
      ) : (
        music && (
          <>
            <label>
              <input
                type="checkbox"
                checked={practical}
                onChange={(e) => setPractical(e.target.checked)}
              />{' '}
              Music practical
            </label>
            {practical && <Input label="Performance task" name="task" required />}
          </>
        )
      )}
    </Task>
  );
}

const sections = [
  'introduction',
  'lesson_development',
  'learner_activities',
  'assessment_strategy',
  'differentiation',
  'conclusion',
] as const;
function Lesson({ lesson: l }: { lesson: Records['lesson'] }) {
  const { can, send } = useClassroom();
  const [review, setReview] = useState(false);
  const editable = ['DRAFT', 'REVIEWED'].includes(l.status) && can('lesson_update');
  const reviewable = ['DRAFT', 'GENERATED'].includes(l.status) && can('lesson_review');
  const reviewing = reviewable && (review || !editable);
  return (
    <details className={section}>
      <summary>
        {l.title} · {l.status}
      </summary>
      {l.planned_outcomes.map((o) => (
        <p key={o.outcome_id}>
          {o.code} · {o.text}
        </p>
      ))}
      {editable || reviewable ? (
        <>
          {editable && reviewable && (
            <label>
              <input
                type="checkbox"
                checked={review}
                onChange={(e) => setReview(e.target.checked)}
              />{' '}
              Review completed content
            </label>
          )}
          <Task
            label={reviewing ? 'Mark reviewed' : 'Save lesson changes'}
            submit={(f) => {
              const content = {
                title: value(f, 'title'),
                ...Object.fromEntries(sections.map((k) => [k, value(f, k)])),
              };
              if (reviewing) void send('lesson_review', { id: l.id, reviewed_content: content });
              else void send('lesson_update', { id: l.id, ...content });
            }}
          >
            <Input label="Title" name="title" defaultValue={l.title} required />
            {sections.map((k) => (
              <Notes
                key={k}
                name={k}
                initial={l[k]}
                label={k.replaceAll('_', ' ')}
                optional={!reviewing}
              />
            ))}
          </Task>
        </>
      ) : (
        sections.map((k) => <p key={k}>{l[k]}</p>)
      )}
      {l.status === 'REVIEWED' && can('lesson_schedule') && <Schedule id={l.id} />}
    </details>
  );
}
export function Lessons() {
  const lessons = useRecords('lesson');
  const { can } = useClassroom();
  const apps = useRecords('scheme_application', undefined, can('lesson_create'));
  const schemes = useRecords('scheme', undefined, can('lesson_create'));
  const [app, setApp] = useState(0);
  const selected = apps.rows.find((a) => a.id === app);
  const scheme = schemes.rows.find((s) => s.id === selected?.scheme_id);
  return (
    <>
      {can('lesson_create') && (
        <div className={section}>
          <Choice
            label="Prepare from an active scheme"
            name="application"
            onChange={(v) => setApp(Number(v))}
            options={apps.rows
              .filter((a) => a.status === 'ACTIVE')
              .flatMap((a) =>
                schemes.rows
                  .filter((s) => s.id === a.scheme_id)
                  .map((s) => ({ value: a.id, label: s.title })),
              )}
          />
          {apps.more}
          {schemes.more}
          {scheme && <Prepare key={app} scheme={scheme} application={app} />}
        </div>
      )}
      <List more={lessons.more} empty={!lessons.rows.length}>
        {lessons.rows.map((l) => (
          <Lesson key={l.id} lesson={l} />
        ))}
      </List>
    </>
  );
}
