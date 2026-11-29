'use client';

import { useEffect, useMemo, useState } from 'react';
import NextLink from 'next/link';

import { Button } from '@/app/components/ui/Button';
import { AppErrorBanner } from '@/app/components/ui/errors';
import Modal from '@/app/components/ui/Modal';
import { resolveAcademicSetupError, type AppError } from '@/app/core/errors';
import { useAcademicYearTransition, useCohorts, useSubjects } from '@/app/core/hooks/useAcademic';
import {
  renderCohortRolloverConfiguration,
  type CohortRolloverConfigurationValue,
} from '@/app/core/registry/cohortRolloverConfiguration';
import type {
  AcademicYear,
  AcademicYearTransitionPlanItem,
  AcademicYearTransitionPreview,
  AcademicYearTransitionRequest,
  AcademicYearTransitionResult,
  YearTransitionCohortRequest,
  YearTransitionLearnerDecision,
} from '@/app/core/types/academic';

const EMPTY_CONFIGURATION: CohortRolloverConfigurationValue = {
  pathwayId: '',
  trackId: '',
  combinationId: '',
};

function toRegistryConfiguration(
  value: YearTransitionCohortRequest['curriculum_configuration'],
): CohortRolloverConfigurationValue {
  return {
    pathwayId: value?.pathway_id ? String(value.pathway_id) : '',
    trackId: value?.track_id ? String(value.track_id) : '',
    combinationId: value?.combination_id ? String(value.combination_id) : '',
  };
}

function fromRegistryConfiguration(value: CohortRolloverConfigurationValue) {
  return {
    pathway_id: value.pathwayId ? Number(value.pathwayId) : undefined,
    track_id: value.trackId ? Number(value.trackId) : undefined,
    combination_id: value.combinationId ? Number(value.combinationId) : undefined,
  };
}

function resultMessage(item: AcademicYearTransitionResult['items'][number]): string {
  if (item.status === 'COMPLETED') {
    if (item.kind === 'INTAKE') return 'The intake cohort structure was reconciled without changing existing learners or teaching records.';
    if (item.kind === 'TERMINAL') return 'Terminal learner decisions were handled for the destination year mode.';
    return 'Destination cohort, compatible subjects, eligible teachers, and reviewed learner placements are ready.';
  }
  return item.error?.message || 'This item still needs review.';
}

interface AcademicYearTransitionModalProps {
  destinationYear: AcademicYear;
  academicYears: AcademicYear[];
  curriculumType: string;
  onClose: () => void;
}

export function AcademicYearTransitionModal({
  destinationYear,
  academicYears,
  curriculumType,
  onClose,
}: AcademicYearTransitionModalProps) {
  const sourceOptions = useMemo(
    () => academicYears.filter((year) => (
      year.id !== destinationYear.id
      && year.curriculum === destinationYear.curriculum
      && year.start_date < destinationYear.start_date
    )),
    [academicYears, destinationYear],
  );
  const [request, setRequest] = useState<AcademicYearTransitionRequest>({
    source_academic_year_id: sourceOptions[0]?.id ?? 0,
    cohort_plans: [],
    intake_cohorts: [],
  });
  const [preview, setPreview] = useState<AcademicYearTransitionPreview | null>(null);
  const [reviewedRequest, setReviewedRequest] = useState<string | null>(null);
  const [result, setResult] = useState<AcademicYearTransitionResult | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const transition = useAcademicYearTransition(destinationYear.id);
  const { subjects: curriculumSubjects, loading: subjectsLoading } = useSubjects(
    destinationYear.curriculum ?? undefined,
  );
  const { cohorts: destinationCohorts } = useCohorts({
    academic_year: destinationYear.id,
    curriculum: destinationYear.curriculum ?? undefined,
  });
  const busy = transition.reviewing || transition.executing || transition.resuming;
  const requestKey = JSON.stringify(request);
  const reviewIsCurrent = Boolean(preview && reviewedRequest === requestKey);

  useEffect(() => {
    if (result || transition.loadingExistingTransitions) return;
    const latest = transition.existingTransitions[0];
    if (latest) {
      setResult(latest);
      setRequest(latest.request_payload);
    }
  }, [result, transition.existingTransitions, transition.loadingExistingTransitions]);

  const markRequest = (updater: (current: AcademicYearTransitionRequest) => AcademicYearTransitionRequest) => {
    setRequest(updater);
    setReviewedRequest(null);
    setResult(null);
    setError(null);
  };

  const cohortRequest = (item: AcademicYearTransitionPlanItem): YearTransitionCohortRequest => {
    const existing = request.cohort_plans?.find(
      (row) => row.source_cohort_id === item.source_cohort?.id,
    );
    return existing ?? {
      source_cohort_id: item.source_cohort!.id,
      destination_level: item.destination?.level ?? '',
      destination_stream: item.destination?.stream ?? item.source_cohort?.stream ?? '',
      curriculum_configuration: item.destination?.curriculum_configuration ?? {},
      destination_cohort_id: item.destination?.destination_cohort_id ?? undefined,
      repeat_destination_cohort_id: item.destination?.repeat_destination_cohort_id ?? undefined,
      reconcile_existing_rollover: item.reconcile_existing_rollover ?? false,
      confirm_subjects: item.confirm_subjects ?? false,
      carry_structure: item.structure_carry?.decision !== 'DO_NOT_CARRY',
      confirm_teacher_inheritance: item.confirm_teacher_inheritance ?? false,
      learner_decisions: item.learners
        .filter((learner) => learner.decision)
        .map((learner) => ({
          student_id: learner.student_id,
          decision: learner.decision!,
        })),
    };
  };

  const updateCohort = (
    item: AcademicYearTransitionPlanItem,
    updater: (current: YearTransitionCohortRequest) => YearTransitionCohortRequest,
  ) => {
    markRequest((current) => {
      const updated = updater(cohortRequest(item));
      const others = (current.cohort_plans ?? []).filter(
        (row) => row.source_cohort_id !== updated.source_cohort_id,
      );
      return { ...current, cohort_plans: [...others, updated] };
    });
  };

  const review = async () => {
    if (!request.source_academic_year_id) {
      setError(resolveAcademicSetupError({ message: 'Choose a source academic year.' }, {
        action: 'review',
        entityLabel: 'year transition',
      }));
      return;
    }
    setError(null);
    try {
      const reviewed = await transition.previewTransition(request);
      setPreview(reviewed);
      setReviewedRequest(JSON.stringify(request));
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, {
        action: 'review',
        entityLabel: 'year transition',
      }));
    }
  };

  const confirm = async () => {
    if (!preview || !reviewIsCurrent || !preview.ready) return;
    setError(null);
    try {
      setResult(await transition.executeTransition({
        ...request,
        plan_digest: preview.plan_digest,
      }));
    } catch (caught) {
      const persisted = await transition.reloadExistingTransitions();
      const recovered = persisted.data?.results.find(
        (row) => row.plan_digest === preview.plan_digest,
      );
      if (recovered) {
        setResult(recovered);
        return;
      }
      setError(resolveAcademicSetupError(caught, {
        action: 'submit',
        entityLabel: 'year transition',
      }));
      setReviewedRequest(null);
    }
  };

  const resume = async () => {
    if (!result) return;
    setError(null);
    try {
      setResult(await transition.resumeTransition(result.id));
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, {
        action: 'submit',
        entityLabel: 'year transition',
      }));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Year transition · ${destinationYear.name}`}
      description="Review destination structure, teachers, learner decisions, and empty intake cohorts before any writes."
      size="xl"
      closeDisabled={busy}
    >
      <div className="space-y-5">
        {error ? <AppErrorBanner error={error} onDismiss={() => setError(null)} /> : null}

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
          {destinationYear.transition_eligibility.mode === 'CURRENT_TRANSITION'
            ? `This transition takes effect on ${destinationYear.transition_eligibility.effective_date}; it does not backdate participation.`
            : `Preparation takes effect from ${destinationYear.transition_eligibility.effective_date} when the year is explicitly activated.`}
          {' '}It does not activate {destinationYear.name}, close the source year, or change existing terms.
          Attendance, sessions, scores, evidence, reports, timetables, schemes, lesson plans, assessments, and projects stay in their original year.
        </div>

        <label className="block text-sm font-medium text-gray-800">
          Source academic year
          <select
            aria-label="Source academic year"
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
            value={request.source_academic_year_id || ''}
            disabled={busy || Boolean(result)}
            onChange={(event) => markRequest(() => ({
              source_academic_year_id: Number(event.target.value),
              cohort_plans: [],
              intake_cohorts: [],
            }))}
          >
            <option value="">Select source year</option>
            {sourceOptions.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </label>

        {preview ? (
          <div className="space-y-4">
            {preview.items.filter((item) => item.kind !== 'INTAKE').map((item) => {
              const editable = cohortRequest(item);
              const registryValue = toRegistryConfiguration(editable.curriculum_configuration);
              const configuration = item.kind === 'TERMINAL' ? null : renderCohortRolloverConfiguration({
                curriculumType,
                destinationLevel: editable.destination_level ?? '',
                value: registryValue,
                disabled: busy || Boolean(result),
                onChange: (value) => updateCohort(item, (current) => ({
                  ...current,
                  curriculum_configuration: fromRegistryConfiguration(value),
                })),
              });
              return (
                <section key={item.item_key} className="rounded-lg border border-gray-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-gray-900">{item.source_cohort?.name}</h3>
                      <p className="text-sm text-gray-600">
                        {item.kind === 'TERMINAL'
                          ? 'Terminal level — explicit completion, exit, repeat, or exclusion decisions are required.'
                          : `Destination: ${editable.destination_level || 'decision required'} ${editable.destination_stream || ''}`}
                      </p>
                    </div>
                    {item.existing_rollover ? <span className="rounded bg-blue-100 px-2 py-1 text-xs text-blue-900">Existing proven rollover</span> : null}
                  </div>

                  {item.kind !== 'TERMINAL' ? (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label className="text-sm font-medium text-gray-800">
                        Destination level
                        <input
                          aria-label={`Destination level for ${item.source_cohort?.name}`}
                          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                          value={editable.destination_level ?? ''}
                          disabled={busy || Boolean(result)}
                          onChange={(event) => updateCohort(item, (current) => ({
                            ...current,
                            destination_level: event.target.value,
                          }))}
                        />
                      </label>
                      <label className="text-sm font-medium text-gray-800">
                        Destination stream
                        <input
                          aria-label={`Destination stream for ${item.source_cohort?.name}`}
                          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                          value={editable.destination_stream ?? ''}
                          disabled={busy || Boolean(result)}
                          onChange={(event) => updateCohort(item, (current) => ({
                            ...current,
                            destination_stream: event.target.value,
                          }))}
                        />
                      </label>
                    </div>
                  ) : null}
                  {configuration ? <div className="mt-3">{configuration}</div> : null}

                  {item.kind !== 'TERMINAL' ? (
                    <label className="mt-3 flex items-start gap-2 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
                      <input
                        type="checkbox"
                        aria-label={`Carry structure for ${item.source_cohort?.name}`}
                        checked={editable.carry_structure !== false}
                        disabled={busy || Boolean(result)}
                        onChange={(event) => updateCohort(item, (current) => ({
                          ...current,
                          carry_structure: event.target.checked,
                        }))}
                      />
                      <span>
                        <span className="font-medium">Carry this cohort structure.</span>{' '}
                        {editable.carry_structure !== false
                          ? 'The reviewed destination cohort, compatible subjects, and eligible teaching assignments will continue even when no learners are promoted.'
                          : 'No progressing cohort, compatible subjects, or inherited teachers will be created. Learner completion, exit, exclusion, and repeat decisions remain separate.'}
                      </span>
                    </label>
                  ) : null}

                  {item.kind !== 'TERMINAL' ? (
                    <label className="mt-3 block text-sm font-medium text-gray-800">
                      Existing compatible destination (optional)
                      <select
                        aria-label={`Existing destination for ${item.source_cohort?.name}`}
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                        value={editable.destination_cohort_id ?? ''}
                        disabled={busy || Boolean(result)}
                        onChange={(event) => updateCohort(item, (current) => ({
                          ...current,
                          destination_cohort_id: event.target.value ? Number(event.target.value) : undefined,
                        }))}
                      >
                        <option value="">Create from reviewed rollover</option>
                        {destinationCohorts.filter((cohort) => (
                          cohort.level === editable.destination_level
                          && (cohort.stream ?? '') === (editable.destination_stream ?? '')
                        )).map((cohort) => (
                          <option key={cohort.id} value={cohort.id}>{cohort.name}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  {item.kind !== 'TERMINAL' && (item.existing_rollover || editable.destination_cohort_id) ? (
                    <label className="mt-3 flex items-start gap-2 text-sm text-blue-900">
                      <input
                        type="checkbox"
                        aria-label={`Reconcile existing destination for ${item.source_cohort?.name}`}
                        checked={Boolean(editable.reconcile_existing_rollover)}
                        disabled={busy || Boolean(result)}
                        onChange={(event) => updateCohort(item, (current) => ({
                          ...current,
                          reconcile_existing_rollover: event.target.checked,
                        }))}
                      />
                      Reconcile reviewed promoted learners into the existing destination
                      {item.existing_rollover ? ` cohort #${item.existing_rollover.destination_cohort_id}` : ''}.
                    </label>
                  ) : null}

                  <div className="mt-4 space-y-2">
                    <h4 className="text-sm font-semibold text-gray-900">Learner decisions</h4>
                    {item.learners.length === 0 ? <p className="text-sm text-gray-500">No eligible learners are enrolled in the source cohort.</p> : null}
                    {item.learners.map((learner) => {
                      const decision = editable.learner_decisions.find(
                        (row) => row.student_id === learner.student_id,
                      )?.decision ?? '';
                      const options: YearTransitionLearnerDecision[] = item.kind === 'TERMINAL'
                        ? ['COMPLETE', 'EXIT', 'REPEAT', 'EXCLUDE']
                        : ['PROMOTE', 'REPEAT', 'COMPLETE', 'EXIT', 'EXCLUDE'];
                      return (
                        <label key={learner.student_id} className="grid gap-1 text-sm md:grid-cols-[1fr_13rem] md:items-center">
                          <span>{learner.name} · {learner.admission_number}</span>
                          <select
                            aria-label={`Decision for ${learner.name}`}
                            className="rounded-md border border-gray-300 px-3 py-2"
                            value={decision}
                            disabled={busy || Boolean(result)}
                            onChange={(event) => updateCohort(item, (current) => ({
                              ...current,
                              learner_decisions: [
                                ...current.learner_decisions.filter((row) => row.student_id !== learner.student_id),
                                ...(event.target.value ? [{
                                  student_id: learner.student_id,
                                  decision: event.target.value as YearTransitionLearnerDecision,
                                }] : []),
                              ],
                            }))}
                          >
                            <option value="">Decision required</option>
                            {options.map((option) => <option key={option} value={option}>{option.toLowerCase()}</option>)}
                          </select>
                        </label>
                      );
                    })}
                  </div>
                  {editable.learner_decisions.some((row) => row.decision === 'REPEAT') ? (
                    <label className="mt-3 block text-sm font-medium text-gray-800">
                      Repeat destination cohort
                      <select
                        aria-label={`Repeat destination for ${item.source_cohort?.name}`}
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                        value={editable.repeat_destination_cohort_id ?? ''}
                        disabled={busy || Boolean(result)}
                        onChange={(event) => updateCohort(item, (current) => ({
                          ...current,
                          repeat_destination_cohort_id: event.target.value ? Number(event.target.value) : undefined,
                        }))}
                      >
                        <option value="">Choose same-level destination</option>
                        {destinationCohorts.filter((cohort) => cohort.level === item.source_cohort?.level).map((cohort) => (
                          <option key={cohort.id} value={cohort.id}>{cohort.name}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  {item.curriculum_preview?.incompatible_subjects?.length ? (
                    <label className="mt-4 flex items-start gap-2 text-sm text-amber-900">
                      <input
                        type="checkbox"
                        checked={Boolean(editable.confirm_subjects)}
                        disabled={busy || Boolean(result)}
                        onChange={(event) => updateCohort(item, (current) => ({
                          ...current,
                          confirm_subjects: event.target.checked,
                        }))}
                      />
                      Confirm subjects that cannot continue under the destination curriculum/pathway.
                    </label>
                  ) : null}
                  {item.curriculum_preview?.compatible_subjects?.length ? (
                    <div className="mt-3 text-sm text-gray-700">
                      <span className="font-medium">Compatible destination subjects: </span>
                      {item.curriculum_preview.compatible_subjects.map((subject) => (
                        subject.subject_name ?? subject.subject__name ?? 'Unnamed subject'
                      )).join(', ')}
                    </div>
                  ) : null}
                  {item.assignment_preview ? (
                    <div className="mt-3 space-y-1 text-sm text-gray-600">
                      <p>
                        {item.assignment_preview.candidate_assignments.length} eligible teacher assignment(s) proposed;
                        {' '}{item.assignment_preview.skipped_targets.length} skipped with reasons.
                      </p>
                      {item.assignment_preview.candidate_assignments.map((assignment) => (
                        <p key={`${assignment.source_cohort_subject_id}-${assignment.teacher_id}`}>
                          {assignment.teacher_name} → {assignment.subject_name}
                          {assignment.vacancy_state === 'AMBIGUOUS_LEGACY_HISTORY'
                            ? ' (legacy history cannot prove whether this vacancy was intentional)'
                            : ''}
                        </p>
                      ))}
                      {item.assignment_preview.destination_assignments?.map((target) => (
                        <p key={target.destination_cohort_subject_id}>
                          {target.subject_name}: {target.assignments.length
                            ? `currently staffed by ${target.assignments.map((assignment) => assignment.teacher_name).join(', ')}`
                            : 'currently unstaffed'}
                        </p>
                      ))}
                      {item.assignment_preview.skipped_targets.map((skipped, index) => (
                        <p key={`${skipped.source_cohort_subject_id}-${skipped.reason}-${index}`} className="text-amber-800">
                          {skipped.subject_name ?? 'Teaching target'}: {skipped.message ?? skipped.reason}
                        </p>
                      ))}
                      {item.assignment_preview.candidate_assignments.length && editable.destination_cohort_id ? (
                        <label className="mt-2 flex items-start gap-2 text-blue-900">
                          <input
                            type="checkbox"
                            aria-label={`Confirm teacher inheritance for ${item.source_cohort?.name}`}
                            checked={Boolean(editable.confirm_teacher_inheritance)}
                            disabled={busy || Boolean(result)}
                            onChange={(event) => updateCohort(item, (current) => ({
                              ...current,
                              confirm_teacher_inheritance: event.target.checked,
                            }))}
                          />
                          Inherit these eligible teachers only into the reviewed unstaffed targets. Existing, replaced, or explicitly removed destination teachers will not be changed.
                        </label>
                      ) : null}
                    </div>
                  ) : null}
                  {item.blocking_conflicts.length ? (
                    <ul className="mt-3 space-y-1 text-sm text-red-700">
                      {item.blocking_conflicts.map((conflict) => <li key={`${conflict.code}-${conflict.message}`}>{conflict.message}</li>)}
                    </ul>
                  ) : null}
                </section>
              );
            })}

            <section className="rounded-lg border border-dashed border-gray-300 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-gray-900">New-year intake cohorts</h3>
                  <p className="text-sm text-gray-600">Create subject-ready cohorts with zero learners and no inherited teachers.</p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy || Boolean(result)}
                  onClick={() => markRequest((current) => ({
                    ...current,
                    intake_cohorts: [...(current.intake_cohorts ?? []), { level: '', stream: '' }],
                  }))}
                >
                  Add intake cohort
                </Button>
              </div>
              {(request.intake_cohorts ?? []).map((intake, index) => {
                const intakeConfiguration = renderCohortRolloverConfiguration({
                  curriculumType,
                  destinationLevel: intake.level,
                  value: {
                    ...EMPTY_CONFIGURATION,
                    pathwayId: intake.curriculum_configuration?.pathway_id
                      ? String(intake.curriculum_configuration.pathway_id)
                      : '',
                    trackId: intake.curriculum_configuration?.track_id
                      ? String(intake.curriculum_configuration.track_id)
                      : '',
                    combinationId: intake.curriculum_configuration?.combination_id
                      ? String(intake.curriculum_configuration.combination_id)
                      : '',
                  },
                  disabled: busy || Boolean(result),
                  onChange: (value) => markRequest((current) => ({
                    ...current,
                    intake_cohorts: (current.intake_cohorts ?? []).map((row, rowIndex) => (
                      rowIndex === index
                        ? { ...row, curriculum_configuration: fromRegistryConfiguration(value) }
                        : row
                    )),
                  })),
                });
                return (
                <div key={index} className="mt-3 rounded border border-gray-200 p-3">
                  <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                  <input
                    aria-label={`Intake ${index + 1} level`}
                    placeholder="Level"
                    className="rounded-md border border-gray-300 px-3 py-2"
                    value={intake.level}
                    disabled={busy || Boolean(result)}
                    onChange={(event) => markRequest((current) => ({
                      ...current,
                      intake_cohorts: (current.intake_cohorts ?? []).map((row, rowIndex) => (
                        rowIndex === index ? { ...row, level: event.target.value } : row
                      )),
                    }))}
                  />
                  <input
                    aria-label={`Intake ${index + 1} stream`}
                    placeholder="Stream"
                    className="rounded-md border border-gray-300 px-3 py-2"
                    value={intake.stream ?? ''}
                    disabled={busy || Boolean(result)}
                    onChange={(event) => markRequest((current) => ({
                      ...current,
                      intake_cohorts: (current.intake_cohorts ?? []).map((row, rowIndex) => (
                        rowIndex === index ? { ...row, stream: event.target.value } : row
                      )),
                    }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy || Boolean(result)}
                    onClick={() => markRequest((current) => ({
                      ...current,
                      intake_cohorts: (current.intake_cohorts ?? []).filter((_, rowIndex) => rowIndex !== index),
                    }))}
                  >
                    Remove
                  </Button>
                  </div>
                  {intakeConfiguration ? <div className="mt-3">{intakeConfiguration}</div> : null}
                  <label className="mt-3 block text-sm font-medium text-gray-800">
                    Existing intake cohort (optional)
                    <select
                      aria-label={`Intake ${index + 1} existing cohort`}
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                      value={intake.destination_cohort_id ?? ''}
                      disabled={busy || Boolean(result)}
                      onChange={(event) => markRequest((current) => ({
                        ...current,
                        intake_cohorts: (current.intake_cohorts ?? []).map((row, rowIndex) => (
                          rowIndex === index ? {
                            ...row,
                            destination_cohort_id: event.target.value ? Number(event.target.value) : undefined,
                            reconcile_existing: Boolean(event.target.value),
                          } : row
                        )),
                      }))}
                    >
                      <option value="">Create a new intake</option>
                      {destinationCohorts.filter((cohort) => (
                        cohort.level === intake.level && (cohort.stream ?? '') === (intake.stream ?? '')
                      )).map((cohort) => (
                        <option key={cohort.id} value={cohort.id}>{cohort.name} · {cohort.students_count} learners</option>
                      ))}
                    </select>
                  </label>
                  <fieldset className="mt-3">
                    <legend className="text-sm font-medium text-gray-800">Configured subjects</legend>
                    {subjectsLoading ? <p className="text-sm text-gray-500">Loading subjects...</p> : null}
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      {curriculumSubjects.map((subject) => (
                        <label key={subject.id} className="flex items-center gap-2 text-sm text-gray-700">
                          <input
                            type="checkbox"
                            aria-label={`Intake ${index + 1} subject ${subject.name}`}
                            checked={(intake.subject_ids ?? []).includes(subject.id)}
                            disabled={busy || Boolean(result)}
                            onChange={(event) => markRequest((current) => ({
                              ...current,
                              intake_cohorts: (current.intake_cohorts ?? []).map((row, rowIndex) => {
                                if (rowIndex !== index) return row;
                                const selected = new Set(row.subject_ids ?? []);
                                if (event.target.checked) selected.add(subject.id);
                                else selected.delete(subject.id);
                                return { ...row, subject_ids: [...selected].sort((a, b) => a - b) };
                              }),
                            }))}
                          />
                          {subject.name} ({subject.code})
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {preview.items.find((item) => item.kind === 'INTAKE' && item.position === preview.items.filter((row) => row.kind !== 'INTAKE').length + index)?.blocking_conflicts.length ? (
                    <ul className="mt-3 space-y-1 text-sm text-red-700">
                      {preview.items
                        .find((item) => item.kind === 'INTAKE' && item.position === preview.items.filter((row) => row.kind !== 'INTAKE').length + index)
                        ?.blocking_conflicts.map((conflict) => (
                          <li key={`${conflict.code}-${conflict.message}`}>{conflict.message}</li>
                        ))}
                    </ul>
                  ) : null}
                </div>
                );
              })}
            </section>
          </div>
        ) : null}

        {result ? (
          <section className="rounded-lg border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-900">Preparation result · {result.status.toLowerCase()}</h3>
            <div className="mt-3 space-y-2">
              {result.items.map((item) => (
                <div key={item.id} className="rounded border border-gray-200 p-3 text-sm">
                  <div className="font-medium">{item.plan.source_cohort?.name ?? `${item.plan.destination?.level} intake`} · {item.status.toLowerCase()}</div>
                  <p className="text-gray-600">{resultMessage(item)}</p>
                </div>
              ))}
            </div>
            {result.permitted_actions.resume ? (
              <Button type="button" className="mt-3" onClick={resume} disabled={busy}>
                {transition.resuming ? 'Resuming remaining items...' : 'Resume remaining items'}
              </Button>
            ) : null}
            {result.permitted_actions.fresh_review_required
              && destinationYear.transition_eligibility.can_execute ? (
              <Button
                type="button"
                variant="secondary"
                className="mt-3 ml-2"
                onClick={() => {
                  setRequest(result.request_payload);
                  setResult(null);
                  setPreview(null);
                  setReviewedRequest(null);
                }}
                disabled={busy}
              >
                Create fresh reviewed plan
              </Button>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
          <p className="text-xs text-gray-600">
            Activation and source-year closure remain separate lifecycle actions.{' '}
            <NextLink className="underline" href="/academic/years">Return to year actions</NextLink>
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>Close</Button>
            {!result ? (
              <>
                <Button type="button" variant="secondary" onClick={review} disabled={busy || !request.source_academic_year_id}>
                  {transition.reviewing ? 'Reviewing transition...' : preview ? 'Review updated plan' : 'Review transition'}
                </Button>
                <Button
                  type="button"
                  onClick={confirm}
                  disabled={busy || !preview?.ready || !reviewIsCurrent}
                >
                  {transition.executing ? 'Preparing destination year...' : 'Confirm reviewed plan'}
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
