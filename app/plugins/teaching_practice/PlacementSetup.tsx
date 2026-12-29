'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Badge } from '@/app/components/ui/Badge';
import { ResponsiveActionSheet } from '@/app/components/ui/actions/ResponsiveActionSheet';
import { Input } from '@/app/components/ui/Input';
import { Select } from '@/app/components/ui/Select';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { AcademicDateFields } from '@/app/core/components/academic/AcademicDateFields';
import { resolveAcademicSetupError, type AppError } from '@/app/core/errors';
import { placementAPI, type ConfigurationAction, type PlacementSchool, type PlacementSnapshot } from './placementApi';
import { rowLabel, setupActions, setupFields, setupPayload, type PlacementCatalogue } from './placementSetupFields';
import PlacementTeaching from './PlacementTeaching';
import { usePlacementSetup } from './usePlacementSetup';

const blockerCopy: Record<string, string> = {
  curriculum_required: 'Select a curriculum.',
  cohort_required: 'Add a class.',
  curriculum_unavailable: 'The curriculum is unavailable.',
  configured_term_required: 'Complete calendar setup for the applicable term.',
  cohort_configuration_incomplete: 'Complete the class pathway and track.',
  teaching_subject_required: 'Register a subject for the class.',
  own_assignment_required: 'Assign yourself to the class subject.',
  learner_roster_required: 'Enroll a learner in the class.',
  subject_enrollment_required: 'Enroll the learner in a class subject.',
};

function SchoolForm({ reassign, disabled, error, onSubmit }: {
  reassign?: boolean; disabled: boolean; error?: AppError;
  onSubmit: (school: PlacementSchool, reason: string) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (name: string) => String(values.get(name) ?? '').trim();
    onSubmit({ reference_code: read('reference_code'), name: read('name'), address: read('address') }, read('reason'));
  }

  return <form className="space-y-3" onSubmit={submit}>
    <fieldset disabled={disabled} className="space-y-3">
      {reassign && <p>Reassignment starts a new academic environment. Existing records stay with the original placement.</p>}
      <Input name="reference_code" label="School reference code" required maxLength={64} pattern="[A-Za-z0-9_\-]+"
        helperText="Use letters, numbers, underscores or hyphens." error={error?.fieldErrors?.reference_code?.[0]} />
      <Input name="name" label="School name" required maxLength={200} error={error?.fieldErrors?.name?.[0]} />
      <Input name="address" label="School address" optional maxLength={1000} error={error?.fieldErrors?.address?.[0]} />
      {reassign && <Input name="reason" label="Reason for reassignment" required maxLength={500} error={error?.fieldErrors?.reason?.[0]} />}
      <Button type="submit">{reassign ? 'Reassign school' : 'Save placement school'}</Button>
    </fieldset>
  </form>;
}

function ConfigurationForm({ snapshot, disabled, error, onSave, task, onTaskChange }: {
  snapshot: PlacementSnapshot; disabled: boolean; error?: AppError;
  onSave: (action: ConfigurationAction, data: Record<string, unknown>) => void;
  task?: ConfigurationAction;
  onTaskChange: (task: ConfigurationAction) => void;
}) {
  const action = task ?? (snapshot.resources.curriculum?.length ? 'year' : 'curriculum');
  const [values, setValues] = useState<Record<string, string>>({});
  const [catalogueResult, setCatalogueResult] = useState<{ id: number; data?: PlacementCatalogue; error?: AppError }>();
  const [catalogueAttempt, setCatalogueAttempt] = useState(0);
  const selectedCohort = snapshot.resources.cohort?.find(row => String(row.id) === values.cohort_id);
  const catalogueId = action === 'subject' ? Number(values.curriculum_id)
    : action === 'cohort_curriculum' ? Number(selectedCohort?.curriculum_id) : 0;

  useEffect(() => {
    if (!catalogueId) return;
    let current = true;
    placementAPI.catalogue(snapshot.placement_id, catalogueId).then(data => {
      if (current) setCatalogueResult({ id: catalogueId, data });
    }).catch(reason => {
      if (current) setCatalogueResult({ id: catalogueId, error: resolveAcademicSetupError(reason,
        { action: 'load', entityLabel: 'CBC catalogue' }) });
    });
    return () => { current = false; };
  }, [snapshot.placement_id, catalogueId, catalogueAttempt]);

  const catalogue = catalogueResult?.id === catalogueId ? catalogueResult : undefined;
  const fields = setupFields(snapshot, action, values, catalogue?.data);
  const missingOptions = fields.some(field => !field.optional && field.options?.length === 0);
  const change = (name: string, value: string) => {
    if (name === 'id') {
      const row = snapshot.resources[action]?.find(item => String(item.id) === value);
      setValues(row ? Object.fromEntries(Object.entries({
        id: row.id, curriculum: row.curriculum_id, academic_year: row.academic_year_id, name: row.name,
        start_date: row.start_date, end_date: row.end_date, level: row.level, stream: row.stream,
        term: row.term_id, title: row.title, admission_number: row.admission_number,
        first_name: row.first_name, last_name: row.last_name,
      }).filter(([, item]) => item != null).map(([key, item]) => [key, String(item)])) : {});
      return;
    }
    setValues(previous => ({ ...previous, [name]: value,
      ...(name === 'curriculum' ? { academic_year: '' } : {}),
      ...(name === 'pathway_id' || name === 'cohort_id' ? { track_id: '', subject_id: '' } : {}),
      ...(name === 'curriculum_id' || name === 'level' ? { catalog_subject_id: '' } : {}),
      ...(name === 'cohort_id' ? { pathway_id: '' } : {}),
    }));
  };

  return <form className="space-y-3" onSubmit={event => {
    event.preventDefault();
    onSave(action, action === 'curriculum' ? { plugin_key: 'cbc' } : setupPayload(fields, values));
  }}>
    <fieldset disabled={disabled} className="space-y-3">
      <Select label="Setup task" value={action} options={Object.entries(setupActions).map(([value, label]) => ({ value, label }))}
        onChange={event => { onTaskChange(event.target.value as ConfigurationAction); setValues({}); }} />
      {action === 'curriculum' && <p>CBC/CBE · Grades 10 and 11</p>}
      {fields.filter(field => field.name !== 'start_date' && field.name !== 'end_date').map(field => field.options ? <Select key={field.name} label={field.label} name={field.name}
        required={!field.optional} optional={field.optional} value={values[field.name] ?? ''}
        options={[{ value: '', label: field.options.length ? 'Select…' : 'No options available' }, ...field.options]}
        error={error?.fieldErrors?.[field.name]?.[0]} onChange={event => change(field.name, event.target.value)} />
        : field.name === 'affects_learning' && values.id ? <Select key={field.name} label={field.label}
          value={values[field.name] ?? ''} options={[
            { value: '', label: 'Keep existing value' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' },
          ]} onChange={event => change(field.name, event.target.value)} />
        : field.type === 'checkbox' ? <label key={field.name} className="flex items-center gap-2">
          <input type="checkbox" checked={values[field.name] === undefined ? field.checked : values[field.name] === 'true'}
            onChange={event => change(field.name, String(event.target.checked))} />{field.label}
        </label>
        : <Input key={field.name} name={field.name} label={field.label} type={field.type} value={values[field.name] ?? ''}
          required={!field.optional} optional={field.optional} error={error?.fieldErrors?.[field.name]?.[0]}
          onChange={event => change(field.name, event.target.value)} />)}
      {fields.some(field => field.name === 'start_date') && <AcademicDateFields values={values} onChange={change}
        error={field => error?.fieldErrors?.[field]?.[0]} />}
      {catalogueId > 0 && !catalogue && <p role="status">Loading CBC catalogue…</p>}
      {catalogue?.error && <AppErrorBanner error={catalogue.error} onAction={() => {
        setCatalogueResult(undefined);
        setCatalogueAttempt(attempt => attempt + 1);
      }} />}
      {missingOptions && <p>Complete the related setup or make a selection above to continue.</p>}
      <Button type="submit" disabled={missingOptions}>{action === 'validate' ? 'Validate configuration' : 'Save setup'}</Button>
    </fieldset>
  </form>;
}

export default function PlacementSetup({ teachingPeriodId, enrollmentId, placementId, canActivate, refreshLobby }: {
  teachingPeriodId?: number; enrollmentId: number; placementId: number | null; canActivate: boolean; refreshLobby: () => void;
}) {
  const setup = usePlacementSetup(enrollmentId, placementId, refreshLobby);
  const [reassigning, setReassigning] = useState(false);
  const [task, setTask] = useState<ConfigurationAction>();
  const { snapshot, error, busy, retry } = setup;
  const [confirmActivate, setConfirmActivate] = useState(false);
  useEffect(() => { if (snapshot?.activated_at) setConfirmActivate(false); }, [snapshot?.activated_at]);
  const blockers = error?.serverContext?.blockers;
  const disabled = busy || Boolean(retry);

  return <section className="theme-card space-y-4 rounded-lg border p-5" aria-busy={busy}>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">{snapshot?.school_name ?? 'Placement school'}</h2><p className="mt-1 text-sm theme-text-muted">Set up and activate your own teaching environment.</p></div><Badge variant={snapshot?.activated_at ? 'success' : snapshot?.validated_at ? 'info' : 'warning'}>{snapshot?.activated_at ? 'Active' : snapshot?.validated_at ? 'Validated' : snapshot ? 'Setup in progress' : 'Placement pending'}</Badge></div>
    {setup.notice && <p role="status" className="theme-success-surface rounded-lg p-3 text-sm">{setup.notice}</p>}
    {error && !confirmActivate && <AppErrorBanner error={error} />}
    {Array.isArray(blockers) && <div className="theme-warning-surface rounded-lg p-4"><h3 className="font-semibold">Complete these requirements before activation</h3><ul className="mt-2 list-disc pl-5">
      {blockers.map(value => {
        const [code, id] = String(value).split(':');
        const row = code.includes('learner') || code === 'subject_enrollment_required'
          ? snapshot?.resources.learner?.find(item => String(item.id) === id)
          : code.endsWith('cohort') || ['configured_term_required', 'cohort_configuration_incomplete', 'teaching_subject_required', 'learner_roster_required'].includes(code)
            ? snapshot?.resources.cohort?.find(item => String(item.id) === id) : undefined;
        return <li key={String(value)}>{row ? `${rowLabel(row)} · ` : ''}{blockerCopy[code] ?? 'Review the required placement configuration.'}</li>;
      })}
    </ul></div>}
    {retry && !confirmActivate && <Button type="button" disabled={busy} onClick={retry}>Retry the same submission</Button>}
    {setup.placementId === null && <SchoolForm disabled={disabled} error={error} onSubmit={setup.begin} />}
    {setup.placementId !== null && !snapshot && (error
      ? <Button type="button" disabled={disabled} onClick={setup.refresh}>Reload placement</Button>
      : <p role="status">Loading placement configuration…</p>)}
    {snapshot && <>
      {snapshot.truncated_resources.length > 0 && <p role="status">Only the first 500 records are shown for: {
        snapshot.truncated_resources.map(resource => resource.replaceAll('_', ' ')).join(', ')}.</p>}
      <details>
        <summary>Saved placement records</summary>
        <ul className="list-disc space-y-1 pl-5">
          {Object.entries(snapshot.resources).map(([resource, records]) => <li key={resource}>
            {resource.replaceAll('_', ' ')} · {records.length}{snapshot.truncated_resources.includes(resource) ? '+' : ''}
          </li>)}
        </ul>
      </details>
      {snapshot.activated_at ? <p>Placement activated. Academic configuration is locked.</p> : <>
        {snapshot.validated_at && <p>Configuration validated. Activation checks your current practice period and school term.</p>}
        <ConfigurationForm key={snapshot.revision} snapshot={snapshot} disabled={disabled || reassigning}
          error={error} onSave={setup.configure} task={task} onTaskChange={setTask} />
        {snapshot.validated_at && canActivate && <Button type="button" disabled={disabled} onClick={() => setConfirmActivate(true)}>Activate placement</Button>}
      </>}
      {teachingPeriodId && snapshot.activated_at && snapshot.placement_id === placementId && !reassigning &&
        <PlacementTeaching snapshot={snapshot} enrollmentId={enrollmentId} periodId={teachingPeriodId} />}
      {!reassigning && <Button type="button" variant="secondary" disabled={disabled} onClick={() => setReassigning(true)}>Change placement school</Button>}
      {reassigning && <>
        <SchoolForm reassign disabled={disabled} error={error} onSubmit={setup.reassign} />
        <Button type="button" variant="secondary" disabled={disabled} onClick={() => setReassigning(false)}>Cancel reassignment</Button>
      </>}
    </>}
    <ResponsiveActionSheet open={confirmActivate} onClose={() => { if (!busy) setConfirmActivate(false); }} closeDisabled={busy} title="Activate placement" description="Activation locks academic configuration for this placement."><div className="space-y-4">{error && <AppErrorBanner error={error} />}{Array.isArray(blockers) && <ul className="theme-warning-surface list-disc rounded-lg p-4 pl-8 text-sm">{blockers.map(item => { const code = String(item).split(':')[0]; return <li key={String(item)}>{blockerCopy[code] ?? 'Review the required placement configuration.'}</li>; })}</ul>}{retry && <Button variant="secondary" disabled={busy} onClick={retry}>Retry the same activation</Button>}<p>Confirm that the validated academic configuration is ready for teaching.</p><div className="flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => setConfirmActivate(false)}>Cancel</Button><Button disabled={busy || Boolean(retry)} onClick={setup.activate}>{busy ? 'Activating…' : 'Confirm activation'}</Button></div></div></ResponsiveActionSheet>
  </section>;
}
