import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { Choice, Task, Notes, value, instant, number, type Fields } from './TPControls';
import { useTPRead } from './useTPRead';
import { List, section } from './teachingRecords';
import {
  useDiscovery,
  useProfessionalCommand,
  useProfessionalRecords,
  useTPPermissions,
} from './useSupervision';
import { oversightAPI, type Target, type Visit, type Evaluation } from './supervisionApi';
import { EvidenceItem, PlacementEvidence } from './PlacementEvidence';

type Send = ReturnType<typeof useProfessionalCommand>['send'];
const time = (v: string | null) => (v ? new Date(v).toLocaleString() : '—');
function Times({ prefix }: { prefix: 'scheduled' | 'observed' }) {
  const label = prefix === 'scheduled' ? 'Planned' : 'Actual observation';
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {['start', 'end'].map((k) => (
        <Input
          key={k}
          name={prefix + '_' + k}
          label={label + ' ' + k + ' (local)'}
          type="datetime-local"
          step="1"
          required
        />
      ))}
    </div>
  );
}

function VisitEditor({ visit: v, send }: { visit: Visit; send: Send }) {
  const run = (action: string, fields: Fields) =>
    void send(
      'supervisions',
      { action, assignment_id: v.assignment_id, data: { id: v.id, ...fields } },
      v.revision,
    );
  return (
    <div className="space-y-3">
      <Task
        label={v.status === 'DRAFT' ? 'Schedule visit' : 'Reschedule visit'}
        submit={(f) =>
          run(v.status === 'DRAFT' ? 'schedule' : 'reschedule', {
            scheduled_start: instant(f, 'scheduled_start'),
            scheduled_end: instant(f, 'scheduled_end'),
          })
        }
      >
        <Times prefix="scheduled" />
      </Task>
      <Task
        label="Save observation notes"
        submit={(f) => run('notes', { observation_notes: value(f, 'notes') })}
      >
        <Notes label="Observation notes" name="notes" initial={v.observation_notes} />
      </Task>
      <details>
        <summary>Complete observation</summary>
        <Task
          label="Complete visit"
          submit={(f) =>
            run('complete', {
              observed_start: instant(f, 'observed_start'),
              observed_end: instant(f, 'observed_end'),
              observation_notes: value(f, 'notes'),
            })
          }
        >
          <Times prefix="observed" />
          <Notes
            label="Final observation notes"
            name="notes"
            initial={v.observation_notes}
            optional
          />
        </Task>
      </details>
      <details>
        <summary>Cancel visit</summary>
        <Task
          label="Confirm cancellation"
          danger
          submit={(f) => run('cancel', { observation_notes: value(f, 'notes') })}
        >
          <Notes label="Retained notes" name="notes" initial={v.observation_notes} optional />
        </Task>
      </details>
    </div>
  );
}

function Feedback({ evaluation: e }: { evaluation: Evaluation }) {
  return (
    <>
      <h5 className="font-semibold">
        {e.author_name} · Visit {e.supervision_id} · Version {e.version}
      </h5>
      <p>
        {e.released_at
          ? 'Released ' + time(e.released_at)
          : e.finalized_at
            ? 'Finalized · awaiting release'
            : 'Draft'}
      </p>
      {e.correction_reason && <p>Correction · {e.correction_reason}</p>}
      <p className="whitespace-pre-wrap">{e.feedback}</p>
      {Object.entries(e.observations ?? {}).map(([key, note]) => (
        <p key={key}>
          {key} · {note}
        </p>
      ))}
      {e.rubric_snapshot?.reference ? (
        <p>
          {e.rubric_snapshot.reference} · {e.rubric_snapshot.version}
        </p>
      ) : (
        <p>Observation only</p>
      )}
      {e.rubric_snapshot?.criteria?.map((c) => (
        <p key={c.key}>
          {c.label} · {e.responses[c.key]}
        </p>
      ))}
    </>
  );
}

function EvaluationEditor({
  evaluation: e,
  visit,
  send,
}: {
  evaluation: Evaluation;
  visit: Visit;
  send: Send;
}) {
  const rights = useTPPermissions();
  const existing = Object.entries(e.observations ?? {});
  const [count, setCount] = useState(existing.length);
  const [duplicate, setDuplicate] = useState(false);
  const run = (action: string, data: Fields) =>
    void send('evaluations', { action, supervision_id: e.supervision_id, data }, e.revision);
  if (e.finalized_at)
    return (
      <>
        {!e.released_at && rights.release && (
          <Task
            label="Release feedback to student teacher"
            submit={() => run('release', { id: e.id })}
          >
            <label>
              <input type="checkbox" required /> Share this finalized version
            </label>
          </Task>
        )}
        {rights.evaluate && (
          <details>
            <summary>Correct this version</summary>
            <Task
              label="Create correction draft"
              submit={(f) => run('revise', { reason: value(f, 'reason') })}
            >
              <Input label="Correction reason" name="reason" required />
            </Task>
          </details>
        )}
      </>
    );
  if (!rights.evaluate) return null;
  const criteria = e.rubric_snapshot?.criteria ?? [];
  return (
    <>
      <Task
        label="Save evaluation draft"
        submit={(f) => {
          const entries = Array.from({ length: count }, (_, i) => [
            value(f, 'key' + i),
            value(f, 'note' + i),
          ]).filter(([key, note]) => key || note);
          const observations = Object.fromEntries(entries);
          if (
            Object.keys(observations).length !== entries.length ||
            entries.some(([key, note]) => !key || !note)
          ) {
            setDuplicate(true);
            return;
          }
          setDuplicate(false);
          const responses = Object.fromEntries(
            criteria.flatMap((c, i) => (f.get('choice' + i) ? [[c.key, f.get('choice' + i)]] : [])),
          );
          run('save', { id: e.id, observations, responses, feedback: value(f, 'feedback') });
        }}
      >
        <div><h5 className="font-semibold">Professional evaluation</h5><p className="text-sm theme-text-muted">Save feedback and rubric responses as a draft before finalizing.</p></div>
        <Notes label="Professional feedback" name="feedback" initial={e.feedback} />
        {count > 0 && <h6 className="border-t theme-border pt-3 text-sm font-semibold">Named observations</h6>}
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="theme-surface-muted space-y-2 rounded-lg p-3">
            <Input
              label="Observation name"
              maxLength={100}
              name={'key' + i}
              defaultValue={existing[i]?.[0]}
              optional
            />
            <Notes label="Observation" name={'note' + i} initial={existing[i]?.[1]} optional />
          </div>
        ))}
        {duplicate && (
          <p role="alert">Use a unique name and text for each observation, or clear both fields.</p>
        )}
        {count < 50 && (
          <Button variant="secondary" type="button" onClick={() => setCount(count + 1)}>
            Add named observation
          </Button>
        )}
        {criteria.length > 0 && <h6 className="border-t theme-border pt-3 text-sm font-semibold">Approved rubric responses</h6>}
        {criteria.map((c, i) => (
          <Choice
            key={c.key}
            name={'choice' + i}
            label={c.label}
            initial={e.responses[c.key]}
            optional
            options={c.options.map((label) => ({ label, value: label }))}
          />
        ))}
      </Task>
      {visit.status === 'COMPLETED' && e.feedback && (
        <Task label="Finalize saved evaluation" submit={() => run('finalize', { id: e.id })}>
          <label>
            <input type="checkbox" required /> Lock the saved feedback above. Release is a separate
            action.
          </label>
        </Task>
      )}
    </>
  );
}

function Visits({ target, send }: { target: Target; send: Send }) {
  const rights = useTPPermissions();
  const lecturer = target.view === 'assigned';
  const assignments = useDiscovery(
    'responsibilities',
    { period_id: target.period, placement_id: target.placement },
    lecturer && (rights.visit || rights.evaluate || rights.release),
  );
  const visits = useProfessionalRecords(target, 'visits');
  const evaluations = useProfessionalRecords(
    target,
    'evaluations',
    lecturer && (rights.evaluate || rights.release),
  );
  return (
    <>
      {assignments.more}
      {lecturer && rights.visit && assignments.rows.length > 0 && (
        <Task
          label="Create visit draft"
          submit={(f) =>
            void send('supervisions', {
              assignment_id: number(f, 'assignment'),
              action: 'create',
              data: {},
            })
          }
        >
          <Choice
            name="assignment"
            label="Current supervision assignment"
            options={assignments.rows.map((a) => ({
              value: a.id,
              label: a.scope + ' · since ' + time(a.starts_at),
            }))}
          />
        </Task>
      )}
      {evaluations.more}
      <List more={visits.more} empty={!visits.rows.length}>
        {visits.rows
          .filter((v) => target.view !== 'self' || v.status !== 'DRAFT')
          .map((v) => {
            const mine = lecturer && assignments.rows.some((a) => a.id === v.assignment_id);
            const latest = evaluations.rows
              .filter((e) => e.supervision_id === v.id)
              .sort((a, b) => b.version - a.version)[0];
            return (
              <article key={v.id} className={section}>
                <h4>
                  Visit {v.id} · {v.status}
                </h4>
                <p>
                  Planned · {time(v.scheduled_start)} – {time(v.scheduled_end)}
                </p>
                {v.observed_start && (
                  <p>
                    Observed · {time(v.observed_start)} – {time(v.observed_end)}
                  </p>
                )}
                {target.view !== 'self' && <p>{v.observation_notes}</p>}
                {mine && rights.visit && ['SCHEDULED', 'DRAFT'].includes(v.status) && (
                  <VisitEditor key={v.revision} visit={v} send={send} />
                )}
                {mine &&
                  v.status !== 'CANCELLED' &&
                  evaluations.complete &&
                  (latest ? (
                    <details>
                      <summary>Professional evaluation · Version {latest.version}</summary>
                      <Feedback evaluation={latest} />
                      <EvaluationEditor
                        key={latest.id + ':' + latest.revision}
                        evaluation={latest}
                        visit={v}
                        send={send}
                      />
                    </details>
                  ) : (
                    rights.evaluate && (
                      <Button
                        onClick={() =>
                          void send('evaluations', {
                            supervision_id: v.id,
                            action: 'create',
                            data: {},
                          })
                        }
                      >
                        Create evaluation draft
                      </Button>
                    )
                  ))}
              </article>
            );
          })}
      </List>
    </>
  );
}

function Summary({ target }: { target: Target }) {
  const progress = useTPRead(['records', target, 'progress'], () => oversightAPI.progress(target));
  const supervisors = useProfessionalRecords(target, 'supervisors');
  const data = progress.data;
  return (
    <>
      {progress.error && <AppErrorBanner error={progress.error} onAction={progress.reload} />}
      {data && (
        <p>
          {data.completed_visits} observed · {data.scheduled_visits} scheduled ·{' '}
          {data.released_evaluation_revisions} released feedback versions ·{' '}
          {data.latest_portfolio_version
            ? 'Portfolio v' + data.latest_portfolio_version
            : 'No portfolio yet'}
        </p>
      )}
      <h4>Current supervisors</h4>
      <List more={supervisors.more} empty={!supervisors.rows.length}>
        {supervisors.rows.map((s) => (
          <p key={s.id}>
            {s.supervisor_name_snapshot} · {s.scope}
          </p>
        ))}
      </List>
    </>
  );
}

function History({ target, portfolio }: { target: Target; portfolio: boolean }) {
  const evaluations = useProfessionalRecords(target, 'evaluations', !portfolio);
  const portfolios = useProfessionalRecords(target, 'portfolios', portfolio);
  const visible = evaluations.rows.filter(
    (e) => target.view !== 'self' || (e.finalized_at && e.released_at),
  );
  if (!portfolio)
    return (
      <List more={evaluations.more} empty={!visible.length}>
        {visible.map((e) => (
          <article key={e.id} className={section}>
            <Feedback evaluation={e} />
          </article>
        ))}
      </List>
    );
  return (
    <List more={portfolios.more} empty={!portfolios.rows.length}>
      {portfolios.rows.map((p) => (
        <details key={p.id} className={section}>
          <summary>
            Version {p.version} · {time(p.submitted_at)}
          </summary>
          <p>{p.content}</p>
          {p.artifacts.map((a) => (
            <EvidenceItem key={a.kind + a.id} kind={a.kind} row={a.snapshot} />
          ))}
        </details>
      ))}
    </List>
  );
}

export function ProfessionalRecords({ target }: { target: Target }) {
  const [tab, setTab] = useState('Progress');
  const rights = useTPPermissions();
  const command = useProfessionalCommand(target);
  const evidence = target.view === 'assigned' && rights.evidence;
  return (
    <section className={section}>
      <div><h3 className="text-lg font-semibold">Placement professional records</h3><p className="text-sm theme-text-muted">Review placement progress, visits, evaluations and retained evidence.</p></div>
      <div className="flex flex-wrap gap-2">
        {[
          'Progress',
          'Visits',
          target.view === 'self' ? 'Released feedback' : 'Evaluations',
          'Portfolios',
          ...(evidence ? ['Teaching evidence'] : []),
        ].map((label) => (
          <Button
            key={label}
            size="sm"
            aria-pressed={tab === label}
            variant={tab === label ? 'primary' : 'secondary'}
            onClick={() => setTab(label)}
          >
            {label}
          </Button>
        ))}
      </div>
      {target.view === 'assigned' && command.status}
      <fieldset
        disabled={target.view === 'assigned' && command.disabled}
        className="min-w-0 space-y-3"
      >
        {tab === 'Progress' ? (
          <Summary target={target} />
        ) : tab === 'Visits' ? (
          <Visits target={target} send={command.send} />
        ) : tab === 'Teaching evidence' ? (
          evidence && <PlacementEvidence target={target} />
        ) : (
          <History target={target} portfolio={tab === 'Portfolios'} />
        )}
      </fieldset>
    </section>
  );
}

export function StudentRecords() {
  const mine = useDiscovery('mine');
  const [id, setId] = useState(0);
  const row = mine.rows.find((r) => r.id === id);
  return (
    <section className={section}>
      <h2 className="text-xl font-semibold">My professional records</h2>
      <Choice
        label="Current or retained placement"
        name="placement"
        options={mine.rows.map((r) => ({
          value: r.id,
          label: [
            r.enrollment__period__name,
            r.school_name_snapshot,
            r.status,
            time(r.starts_at),
          ].join(' · '),
        }))}
        onChange={(v) => setId(Number(v))}
      />
      {mine.more}
      {mine.complete && !mine.rows.length && <p className="theme-surface-muted rounded-lg p-4 text-sm theme-text-muted">No current or retained placements are available for this account.</p>}
      {row && (
        <ProfessionalRecords
          key={row.id}
          target={{
            period: row.enrollment__period_id,
            placement: row.id,
            enrollment: row.enrollment_id,
            view: 'self',
          }}
        />
      )}
    </section>
  );
}
