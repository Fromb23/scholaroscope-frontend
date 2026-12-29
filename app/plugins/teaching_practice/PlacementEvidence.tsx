import { useState } from 'react';
import { Choice } from './TPControls';
import { List, section, useTPPages } from './teachingRecords';
import { useDiscovery } from './useSupervision';
import {
  oversightAPI,
  type ArtifactKind,
  type Evidence,
  type EvidenceKind,
  type Target,
} from './supervisionApi';

export const artifactNames: Record<ArtifactKind, string> = {
  scheme: 'Scheme',
  scheme_application: 'Scheme application',
  scheme_entry: 'Scheme entry',
  lesson: 'Lesson plan',
  session: 'Session',
  reflection: 'Reflection',
  assessment: 'Assessment',
  assignment: 'Assignment',
};
const names = {
  ...artifactNames,
  attendance: 'Attendance totals',
  coverage: 'CBC outcome coverage',
};
export function EvidenceItem({ kind, row: r }: { kind: EvidenceKind; row: Evidence }) {
  if (kind === 'coverage')
    return (
      <p>
        Outcome {r.learning_outcome_id} · {r.evidence_count} evidence records
      </p>
    );
  if (kind === 'attendance')
    return (
      <p>
        Session {r.session_id} · {r.status} · {r.count}
      </p>
    );
  return (
    <article className={section}>
      <h5 className="font-semibold">
        {names[kind]} {r.id} · {r.title ?? r.name ?? r.session_type ?? r.session_date} {r.status}
      </h5>
      {r.scheme_id && (
        <p>
          Scheme {r.scheme_id} {r.lesson ? '· Lesson ' + r.lesson : ''}
        </p>
      )}
      {r.session_id && <p>Session {r.session_id}</p>}
      <p>
        {r.session_date ?? r.assessment_date ?? r.starts_at} {r.due_at && ' · Due ' + r.due_at}
      </p>
      {r.total_marks != null && <p>Total marks · {r.total_marks}</p>}
      {[
        r.lesson_learning_outcomes,
        r.instructions,
        r.description,
        r.objective_snapshot?.text,
        r.reflection_text,
        r.introduction,
        r.lesson_development,
        r.learner_activities,
        r.assessment_strategy,
        r.conclusion,
      ].map(
        (text, i) =>
          typeof text === 'string' &&
          text && (
            <p key={i} className="whitespace-pre-wrap">
              {text}
            </p>
          ),
      )}
      {r.planned_outcomes?.map((o, i) => (
        <p key={i}>{o.text}</p>
      ))}
      {r.taught_outcomes?.map((o, i) => (
        <p key={i}>
          {o.text} · {o.status}
        </p>
      ))}
      {r.objectives?.length ? <p>Objectives · {r.objectives.join(', ')}</p> : null}
      {r.learning_resources?.length ? <p>Resources · {r.learning_resources.join(', ')}</p> : null}
    </article>
  );
}

export function PlacementEvidence({ target }: { target: Target }) {
  const params = { period_id: target.period, placement_id: target.placement };
  const classes = useDiscovery('classes', params, target.view === 'assigned');
  const [subject, setSubject] = useState(0);
  const [term, setTerm] = useState(0);
  const [kind, setKind] = useState<EvidenceKind>('lesson');
  const selected = classes.rows.some((c) => c.id === subject);
  const terms = useDiscovery('terms', { ...params, class_subject_id: subject }, selected);
  const ready = selected && terms.rows.some((t) => t.id === term);
  const page = useTPPages(
    ['evidence', target, subject, term, kind],
    names[kind],
    (after) => oversightAPI.evidence(target, subject, term, kind, after),
    ready,
  );
  return (
    <div className="space-y-3">
      <Choice
        name="class"
        label="Class subject"
        options={classes.rows.map((c) => ({
          value: c.id,
          label: [c.cohort__academic_year__name, c.cohort__name, c.cohort__stream, c.subject__name]
            .filter(Boolean)
            .join(' · '),
        }))}
        onChange={(v) => {
          setSubject(Number(v));
          setTerm(0);
        }}
      />
      {classes.more}
      {selected && (
        <Choice
          key={subject}
          name="term"
          label="School term"
          options={terms.rows.map((t) => ({
            value: t.id,
            label: t.name + ' · ' + t.start_date + ' – ' + t.end_date,
          }))}
          onChange={(v) => setTerm(Number(v))}
        />
      )}
      {terms.more}
      {ready && (
        <>
          <Choice
            name="resource"
            label="Teaching evidence"
            options={Object.entries(names).map(([value, label]) => ({ value, label }))}
            initial={kind}
            onChange={(v) => {
              if (v) setKind(v as EvidenceKind);
            }}
          />
          <List more={page.more} empty={!page.rows.length}>
            {page.rows.map((r, i) => (
              <EvidenceItem key={i} kind={kind} row={r} />
            ))}
          </List>
        </>
      )}
    </div>
  );
}
