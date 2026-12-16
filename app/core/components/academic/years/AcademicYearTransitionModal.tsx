'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/app/components/ui/Button';
import { useAuth } from '@/app/context/AuthContext';
import { AppErrorBanner } from '@/app/components/ui/errors';
import Modal from '@/app/components/ui/Modal';
import { resolveAcademicSetupError, type AppError } from '@/app/core/errors';
import { useAcademicYearTransition, useCohorts, useSubjects } from '@/app/core/hooks/useAcademic';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import {
  renderCohortRolloverConfiguration,
  type CohortRolloverConfigurationValue,
} from '@/app/core/registry/cohortRolloverConfiguration';
import type {
  AcademicYear,
  AcademicYearTransitionLearnerReview,
  AcademicYearTransitionPlanItem,
  AcademicYearTransitionPreview,
  AcademicYearTransitionRequest,
  AcademicYearTransitionResult,
  YearTransitionCohortRequest,
  YearTransitionCurriculumConfiguration,
  YearTransitionLearnerDecision,
} from '@/app/core/types/academic';
import { PendingSubjectSetupPanel } from './PendingSubjectSetupPanel';

type Step = 'PROGRESSION' | 'EXCEPTIONS' | 'CONFIRM';

const STEPS: Array<{ key: Step; label: string }> = [
  { key: 'PROGRESSION', label: 'Progression' },
  { key: 'EXCEPTIONS', label: 'Exceptions' },
  { key: 'CONFIRM', label: 'Confirm' },
];

const EMPTY_CONFIGURATION: CohortRolloverConfigurationValue = {
  pathwayId: '',
  trackId: '',
  combinationId: '',
};

function fromRegistryConfiguration(value: CohortRolloverConfigurationValue) {
  return {
    pathway_id: value.pathwayId ? Number(value.pathwayId) : undefined,
    track_id: value.trackId ? Number(value.trackId) : undefined,
    combination_id: value.combinationId ? Number(value.combinationId) : undefined,
  };
}

function toRegistryConfiguration(
  value: YearTransitionCurriculumConfiguration,
): CohortRolloverConfigurationValue {
  return {
    pathwayId: value.pathway_id ? String(value.pathway_id) : '',
    trackId: value.track_id ? String(value.track_id) : '',
    combinationId: value.combination_id ? String(value.combination_id) : '',
  };
}

function configurationSummary(item: AcademicYearTransitionPlanItem): string | null {
  const resolution = item.curriculum_preview?.configuration_resolution;
  const summary = resolution?.resolved_summary;
  if (!resolution || !summary) return null;
  const origin =
    resolution.resolution_source === 'INHERITED'
      ? 'inherited'
      : resolution.resolution_source === 'EXISTING_DESTINATION'
        ? 'preserved'
        : 'overridden';
  return [
    `Pathway ${origin}: ${summary.pathway_name}`,
    summary.track_name ? `Track ${summary.track_name}` : null,
    summary.combination_name || summary.combination_code
      ? `Combination ${summary.combination_name || summary.combination_code}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function applyConfigurationToTransitionGroup(
  request: AcademicYearTransitionRequest,
  items: AcademicYearTransitionPlanItem[],
  value: CohortRolloverConfigurationValue,
): AcademicYearTransitionRequest {
  let plans = [...(request.cohort_plans ?? [])];
  items.forEach((item) => {
    if (!item.source_cohort || !item.destination) return;
    const existing = plans.find((row) => row.source_cohort_id === item.source_cohort?.id);
    const hasManualOverride = Boolean(
      existing?.destination_cohort_id ||
      Object.values(existing?.curriculum_configuration ?? {}).some(Boolean),
    );
    if (hasManualOverride) return;
    const updated: YearTransitionCohortRequest = {
      source_cohort_id: item.source_cohort.id,
      destination_level: existing?.destination_level ?? item.destination.level,
      destination_stream: existing?.destination_stream ?? item.destination.stream,
      curriculum_configuration: fromRegistryConfiguration(value),
      confirm_subjects: existing?.confirm_subjects ?? item.confirm_subjects ?? false,
      confirm_pending_subjects:
        existing?.confirm_pending_subjects ?? item.confirm_pending_subjects ?? false,
      destination_cohort_id: existing?.destination_cohort_id ?? undefined,
      repeat_destination_cohort_id:
        existing?.repeat_destination_cohort_id ??
        item.destination.repeat_destination_cohort_id ??
        undefined,
      reconcile_existing_rollover:
        existing?.reconcile_existing_rollover ?? item.reconcile_existing_rollover ?? false,
      carry_structure:
        existing?.carry_structure ?? item.structure_carry?.decision !== 'DO_NOT_CARRY',
      confirm_teacher_inheritance:
        existing?.confirm_teacher_inheritance ?? item.confirm_teacher_inheritance ?? false,
      learner_default_decision: existing?.learner_default_decision,
      learner_decisions: existing?.learner_decisions ?? [],
    };
    plans = [...plans.filter((row) => row.source_cohort_id !== updated.source_cohort_id), updated];
  });
  return { ...request, cohort_plans: plans };
}

function groupKey(item: AcademicYearTransitionPlanItem): string {
  return [
    item.source_cohort?.level ?? 'intake',
    item.kind,
    item.destination?.level ?? 'terminal',
    JSON.stringify(item.destination?.curriculum_configuration ?? {}),
  ].join('|');
}

function resultMessage(item: AcademicYearTransitionResult['items'][number]): string {
  if (item.status === 'PENDING') return 'Waiting to process this cohort.';
  if (item.status === 'IN_PROGRESS') return 'Processing this cohort.';
  if (item.status === 'BLOCKED')
    return (
      item.error?.message ||
      (item.error?.retryable
        ? 'Processing paused. Resume the remaining cohorts.'
        : 'Review this cohort before continuing.')
    );
  if (item.kind === 'INTAKE')
    return 'Intake structure was reconciled without changing existing learners.';
  if (item.kind === 'TERMINAL')
    return 'Reviewed terminal decisions were applied for the destination mode.';
  return 'Reviewed structure, staffing, and learner placements were prepared.';
}

interface AcademicYearTransitionModalProps {
  destinationYear: AcademicYear;
  academicYears: AcademicYear[];
  curriculumType: string;
  onClose: () => void;
}

export function AcademicYearTransitionModal(props: AcademicYearTransitionModalProps) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  if (!activeOrg || !user) return null;
  const contextKey = `${activeOrg?.id}:${user?.id}:${activeOperatingContext}:${workspaceGeneration}:${props.destinationYear.id}:${props.destinationYear.curriculum}`;
  return <AcademicYearTransitionView key={contextKey} {...props} />;
}

function AcademicYearTransitionView({
  destinationYear,
  academicYears,
  curriculumType,
  onClose,
}: AcademicYearTransitionModalProps) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const contextKey = `${activeOrg?.id ?? 'none'}:${user?.id ?? 'none'}:${activeOperatingContext ?? 'none'}:${workspaceGeneration}:${destinationYear.id}:${destinationYear.curriculum}`;
  const sourceOptions = useMemo(
    () =>
      academicYears.filter(
        (year) =>
          year.id !== destinationYear.id &&
          year.curriculum === destinationYear.curriculum &&
          year.start_date < destinationYear.start_date,
      ),
    [academicYears, destinationYear],
  );
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>('PROGRESSION');
  const [request, setRequest] = useState<AcademicYearTransitionRequest>({
    source_academic_year_id: sourceOptions[0]?.id ?? 0,
    group_defaults: [],
    cohort_plans: [],
    intake_cohorts: [],
  });
  const [preview, setPreview] = useState<AcademicYearTransitionPreview | null>(null);
  const [reviewedRequest, setReviewedRequest] = useState<string | null>(null);
  const [reviewedContext, setReviewedContext] = useState<string | null>(null);
  const [result, setResult] = useState<AcademicYearTransitionResult | null>(null);
  const [progressRefreshFailed, setProgressRefreshFailed] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [expandedConfigurations, setExpandedConfigurations] = useState<Set<string>>(new Set());
  const [learnerReview, setLearnerReview] = useState<AcademicYearTransitionLearnerReview | null>(
    null,
  );
  const [learnerSearch, setLearnerSearch] = useState('');
  const [learnerCohortFilter, setLearnerCohortFilter] = useState('');
  const [learnerDecisionFilter, setLearnerDecisionFilter] = useState('');
  const [selectedExceptionDecision, setSelectedExceptionDecision] = useState<
    Record<number, YearTransitionLearnerDecision>
  >({});
  const [intakeConfirmed, setIntakeConfirmed] = useState(false);
  const [finalConfirmed, setFinalConfirmed] = useState(false);
  const [groupConfigurations, setGroupConfigurations] = useState<
    Record<string, CohortRolloverConfigurationValue>
  >({});
  const initialReviewStarted = useRef(false);
  const reviewGeneration = useRef(0);
  const reviewContext = useRef(contextKey);
  reviewContext.current = contextKey;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      reviewGeneration.current += 1;
    };
  }, []);
  const transition = useAcademicYearTransition(destinationYear.id);
  const protectedTransition = useProtectedCommand<
    AcademicYearTransitionRequest & { operation_id: string; expected_revision: string },
    AcademicYearTransitionResult
  >({
    domain: 'academic-year-transition',
    recordId: destinationYear.id,
    execute: (command) => transition.executeTransition(command),
  });
  const { subjects: curriculumSubjects, loading: subjectsLoading } = useSubjects(
    destinationYear.curriculum ?? undefined,
  );
  const { cohorts: destinationCohorts } = useCohorts({
    academic_year: destinationYear.id,
    curriculum: destinationYear.curriculum ?? undefined,
  });
  const busy =
    transition.reviewing ||
    transition.reviewingLearners ||
    transition.executing ||
    transition.resuming;
  const requestKey = JSON.stringify(request);
  const reviewIsCurrent = Boolean(
    preview && reviewedRequest === requestKey && reviewedContext === reviewContext.current,
  );

  useEffect(() => {
    if (result || transition.loadingExistingTransitions) return;
    const latest = transition.existingTransitions.find(row => row.id === Number(searchParams.get('transition'))) ?? transition.existingTransitions[0];
    if (latest) {
      reviewGeneration.current += 1;
      setResult(latest);
      setRequest(latest.request_payload);
    }
  }, [result, transition.existingTransitions, transition.loadingExistingTransitions, searchParams]);

  useEffect(() => {
    if (!result || !['PENDING', 'IN_PROGRESS'].includes(result.status) || !activeOrg || !user)
      return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 1500;
    const poll = async () => {
      let response;
      try {
        response = await transition.reloadExistingTransitions();
      } catch {
        if (!cancelled) {
          setProgressRefreshFailed(true);
          timer = setTimeout(() => void poll(), 15000);
        }
        return;
      }
      if (cancelled) return;
      setProgressRefreshFailed(Boolean(response.error));
      const current = response.data?.results.find((row) => row.id === result.id);
      if (current) setResult(current);
      if (current && !['PENDING', 'IN_PROGRESS'].includes(current.status)) return;
      delay = Math.min(delay * 1.5, 15000);
      timer = setTimeout(() => void poll(), delay);
    };
    timer = setTimeout(() => void poll(), delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // The keyed view resets all manual state on workspace/actor changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.id, result?.status, contextKey]);

  const markRequest = (
    updater: (current: AcademicYearTransitionRequest) => AcademicYearTransitionRequest,
  ) => {
    reviewGeneration.current += 1;
    setRequest(updater);
    setReviewedRequest(null);
    setReviewedContext(null);
    setFinalConfirmed(false);
    setResult(null);
    setError(null);
  };

  const review = async (nextStep?: Step) => {
    const generation = ++reviewGeneration.current;
    const context = reviewContext.current;
    const reviewedKey = JSON.stringify(request);
    setReviewedRequest(null);
    setReviewedContext(null);
    setFinalConfirmed(false);
    if (!request.source_academic_year_id) {
      setError(
        resolveAcademicSetupError(
          { message: 'Choose a source academic year.' },
          { action: 'review', entityLabel: 'year transition' },
        ),
      );
      return null;
    }
    setError(null);
    try {
      const reviewed = await transition.previewTransition(request);
      if (
        !mounted.current ||
        generation !== reviewGeneration.current ||
        context !== reviewContext.current
      )
        return null;
      setPreview(reviewed);
      setReviewedRequest(reviewedKey);
      setReviewedContext(context);
      if (nextStep) setStep(nextStep);
      return reviewed;
    } catch (caught) {
      if (
        !mounted.current ||
        generation !== reviewGeneration.current ||
        context !== reviewContext.current
      )
        return null;
      setError(
        resolveAcademicSetupError(caught, { action: 'review', entityLabel: 'year transition' }),
      );
      return null;
    }
  };

  useEffect(() => {
    if (
      !request.source_academic_year_id ||
      preview ||
      result ||
      transition.loadingExistingTransitions ||
      initialReviewStarted.current
    )
      return;
    initialReviewStarted.current = true;
    void review();
    // Initial compact progression discovery only; subsequent review is explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.source_academic_year_id, transition.loadingExistingTransitions]);

  const cohortRequest = (item: AcademicYearTransitionPlanItem): YearTransitionCohortRequest => {
    const existing = request.cohort_plans?.find(
      (row) => row.source_cohort_id === item.source_cohort?.id,
    );
    return (
      existing ?? {
        source_cohort_id: item.source_cohort!.id,
        destination_level: item.destination?.level ?? '',
        destination_stream: item.destination?.stream ?? item.source_cohort?.stream ?? '',
        // Omission is meaningful: it asks the backend to inherit the source profile.
        curriculum_configuration: undefined,
        destination_cohort_id: item.destination?.destination_cohort_id ?? undefined,
        repeat_destination_cohort_id: item.destination?.repeat_destination_cohort_id ?? undefined,
        reconcile_existing_rollover: item.reconcile_existing_rollover ?? false,
        confirm_subjects: item.confirm_subjects ?? false,
        confirm_pending_subjects: item.confirm_pending_subjects ?? false,
        carry_structure: item.structure_carry?.decision !== 'DO_NOT_CARRY',
        confirm_teacher_inheritance: item.confirm_teacher_inheritance ?? false,
        learner_decisions: [],
      }
    );
  };

  const updateCohort = (
    item: AcademicYearTransitionPlanItem,
    updater: (current: YearTransitionCohortRequest) => YearTransitionCohortRequest,
  ) => {
    markRequest((current) => {
      const updated = updater(cohortRequest(item));
      return {
        ...current,
        cohort_plans: [
          ...(current.cohort_plans ?? []).filter(
            (row) => row.source_cohort_id !== updated.source_cohort_id,
          ),
          updated,
        ],
      };
    });
  };

  const sourceItems = useMemo(
    () => preview?.items.filter((item) => item.kind !== 'INTAKE') ?? [],
    [preview],
  );
  const groups = useMemo(() => {
    const grouped = new Map<string, AcademicYearTransitionPlanItem[]>();
    sourceItems.forEach((item) => {
      const key = groupKey(item);
      grouped.set(key, [...(grouped.get(key) ?? []), item]);
    });
    return [...grouped.entries()];
  }, [sourceItems]);
  const reviewIssues = useMemo(() => {
    const issues = new Map<
      string,
      { code: string; message: string; cohortIds: number[]; names: string[] }
    >();
    if (!reviewIsCurrent) return [];
    sourceItems.forEach((item) =>
      item.blocking_conflicts.forEach((conflict) => {
        const key = `${conflict.code}:${conflict.message}`;
        const issue = issues.get(key) ?? {
          code: conflict.code,
          message: conflict.message,
          cohortIds: [],
          names: [],
        };
        if (item.source_cohort && !issue.cohortIds.includes(item.source_cohort.id)) {
          issue.cohortIds.push(item.source_cohort.id);
          issue.names.push(item.source_cohort.name);
        }
        issues.set(key, issue);
      }),
    );
    return [...issues.values()];
  }, [reviewIsCurrent, sourceItems]);

  const applyGroupDefault = (
    items: AcademicYearTransitionPlanItem[],
    decision: YearTransitionLearnerDecision,
  ) => {
    const ids = items.map((item) => item.source_cohort!.id);
    markRequest((current) => ({
      ...current,
      group_defaults: [
        ...(current.group_defaults ?? []).filter(
          (row) => !row.source_cohort_ids.some((id) => ids.includes(id)),
        ),
        { source_cohort_ids: ids, decision },
      ],
    }));
  };

  const applyPromotionToEligibleGroups = () => {
    const eligible = groups.filter(([, items]) =>
      items.every((item) => item.kind === 'COHORT' && item.progression?.status === 'SUPPORTED'),
    );
    markRequest((current) => ({
      ...current,
      group_defaults: [
        ...(current.group_defaults ?? []).filter(
          (row) =>
            !eligible.some(([, items]) =>
              row.source_cohort_ids.some((id) =>
                items.some((item) => item.source_cohort?.id === id),
              ),
            ),
        ),
        ...eligible.map(([, items]) => ({
          source_cohort_ids: items.map((item) => item.source_cohort!.id),
          decision: 'PROMOTE' as const,
        })),
      ],
    }));
  };

  const addException = (learner: AcademicYearTransitionLearnerReview['results'][number]) => {
    const item = sourceItems.find((row) => row.source_cohort?.id === learner.source_cohort.id);
    const decision =
      selectedExceptionDecision[learner.student_id] ??
      (item?.kind === 'TERMINAL' ? 'COMPLETE' : 'REPEAT');
    if (!item) return;
    updateCohort(item, (current) => ({
      ...current,
      learner_decisions: [
        ...current.learner_decisions.filter((row) => row.student_id !== learner.student_id),
        { student_id: learner.student_id, decision },
      ],
    }));
    setLearnerReview((current) =>
      current
        ? {
            ...current,
            results: current.results.map((row) =>
              row.student_id === learner.student_id
                ? { ...row, decision, is_exception: true }
                : row,
            ),
          }
        : current,
    );
  };

  const removeException = (sourceCohortId: number, studentId: number) => {
    const item = sourceItems.find((row) => row.source_cohort?.id === sourceCohortId);
    if (!item) return;
    updateCohort(item, (current) => ({
      ...current,
      learner_decisions: current.learner_decisions.filter((row) => row.student_id !== studentId),
    }));
    setLearnerReview((current) =>
      current
        ? {
            ...current,
            results: current.results.map((row) =>
              row.student_id === studentId
                ? { ...row, decision: row.default_decision, is_exception: false }
                : row,
            ),
          }
        : current,
    );
  };

  const loadLearners = async (page = 1) => {
    setError(null);
    try {
      setLearnerReview(
        await transition.reviewLearners(request, {
          learner_search: learnerSearch,
          source_cohort_id: learnerCohortFilter ? Number(learnerCohortFilter) : undefined,
          decision: learnerDecisionFilter || undefined,
          page,
          page_size: 25,
        }),
      );
    } catch (caught) {
      setError(
        resolveAcademicSetupError(caught, { action: 'review', entityLabel: 'transition learners' }),
      );
    }
  };

  const confirm = async () => {
    if (!preview || !reviewIsCurrent || !preview.ready || !finalConfirmed) return;
    if (protectedTransition.hasPendingOperation) {
      setError(
        resolveAcademicSetupError(
          { message: 'Recover the pending transition before confirming a changed plan.' },
          { action: 'submit', entityLabel: 'year transition' },
        ),
      );
      return;
    }
    setError(null);
    try {
      setResult(
        await protectedTransition.submit((operation_id) => ({
          ...request,
          plan_digest: preview.plan_digest,
          expected_revision: preview.plan_digest,
          operation_id,
        })),
      );
    } catch (caught) {
      const persisted = await transition.reloadExistingTransitions();
      const recovered = persisted.data?.results.find(
        (row) => row.plan_digest === preview.plan_digest,
      );
      if (recovered) {
        setResult(recovered);
        return;
      }
      setError(
        resolveAcademicSetupError(caught, { action: 'submit', entityLabel: 'year transition' }),
      );
      setReviewedRequest(null);
    }
  };

  const resume = async () => {
    if (!result) return;
    setError(null);
    try {
      setResult(await transition.resumeTransition(result.id));
    } catch (caught) {
      setError(
        resolveAcademicSetupError(caught, { action: 'submit', entityLabel: 'year transition' }),
      );
    }
  };

  const recoverPending = async () => {
    setError(null);
    try {
      const recovered = await protectedTransition.resolvePendingOperation();
      if (recovered) setResult(recovered);
    } catch (caught) {
      setError(
        resolveAcademicSetupError(caught, { action: 'submit', entityLabel: 'year transition' }),
      );
    }
  };

  const sourceYearName =
    sourceOptions.find((year) => year.id === request.source_academic_year_id)?.name ??
    'Source year';
  const totalEligibleForPromotion = groups
    .filter(([, items]) =>
      items.every((item) => item.kind === 'COHORT' && item.progression?.status === 'SUPPORTED'),
    )
    .flatMap(([, items]) => items)
    .reduce((total, item) => total + item.learner_summary.total, 0);
  const hasUnconfirmedIntake = Boolean(request.intake_cohorts?.length) && !intakeConfirmed;
  const exceptionRows = (request.cohort_plans ?? []).flatMap((cohort) =>
    cohort.learner_decisions.map((row) => ({ ...row, source_cohort_id: cohort.source_cohort_id })),
  );

  const footer = protectedTransition.hasPendingOperation ? (
    <div className="flex w-full items-center justify-between gap-3">
      <span className="text-sm text-gray-600">A transition command is pending recovery.</span>
      <Button
        onClick={recoverPending}
        disabled={busy || protectedTransition.storageState === 'loading'}
      >
        Recover pending transition
      </Button>
    </div>
  ) : result ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-gray-600">
        {['PENDING', 'IN_PROGRESS'].includes(result.status)
          ? 'Accepted. Remaining cohorts are being processed.'
          : `Transition result: ${result.status.toLowerCase()}`}
        {progressRefreshFailed ? (
          <span className="block" role="status">
            Progress updates are temporarily unavailable. Your saved transition is safe; updates
            will retry automatically.
          </span>
        ) : null}
      </span>
      <div className="flex gap-2">
        {result.permitted_actions.resume ? (
          <Button onClick={resume} disabled={busy}>
            {transition.resuming ? 'Resuming…' : 'Resume remaining items'}
          </Button>
        ) : null}
        {result.permitted_actions.fresh_review_required &&
        destinationYear.transition_eligibility.can_execute ? (
          <Button
            variant="secondary"
            onClick={() => {
              reviewGeneration.current += 1;
              setRequest(result.request_payload);
              setResult(null);
              setPreview(null);
              setReviewedRequest(null);
              setReviewedContext(null);
              setStep('PROGRESSION');
            }}
            disabled={busy}
          >
            Create fresh plan
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Close
        </Button>
      </div>
    </div>
  ) : (
    <div className="flex w-full items-center justify-between gap-3">
      <Button
        type="button"
        variant="secondary"
        disabled={busy || step === 'PROGRESSION'}
        onClick={() => setStep(step === 'CONFIRM' ? 'EXCEPTIONS' : 'PROGRESSION')}
      >
        Back
      </Button>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {step === 'PROGRESSION' ? (
          <Button
            type="button"
            disabled={busy || !preview || hasUnconfirmedIntake}
            onClick={() => void review('EXCEPTIONS')}
          >
            {transition.reviewing ? 'Reviewing progression…' : 'Continue to exceptions'}
          </Button>
        ) : step === 'EXCEPTIONS' ? (
          <Button type="button" disabled={busy} onClick={() => void review('CONFIRM')}>
            {transition.reviewing ? 'Refreshing summary…' : 'Continue to confirmation'}
          </Button>
        ) : (
          <Button
            type="button"
            disabled={busy || !preview?.ready || !reviewIsCurrent || !finalConfirmed}
            onClick={confirm}
          >
            {transition.executing ? 'Executing reviewed plan…' : 'Execute year transition'}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Year transition · ${destinationYear.name}`}
      description={`${sourceYearName} → ${destinationYear.name} · ${destinationYear.transition_eligibility.mode === 'CURRENT_TRANSITION' ? 'Current transition' : 'Future preparation'} · effective ${destinationYear.transition_eligibility.effective_date ?? 'when eligible'}`}
      size="xl"
      panelClassName="md:max-w-6xl"
      bodyClassName="bg-gray-50"
      closeDisabled={busy}
      footer={footer}
    >
      <div className="space-y-5">
        {error ? <AppErrorBanner error={error} onDismiss={() => setError(null)} /> : null}
        {!result ? (
          <nav aria-label="Year transition steps" className="grid grid-cols-3 gap-2">
            {STEPS.map((entry, index) => (
              <div
                key={entry.key}
                aria-current={step === entry.key ? 'step' : undefined}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${step === entry.key ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-gray-200 bg-white text-gray-500'}`}
              >
                {index + 1}. {entry.label}
              </div>
            ))}
          </nav>
        ) : null}

        {result ? (
          <section className="rounded-xl border border-gray-200 bg-white p-4">
            <h2 className="font-semibold text-gray-900">
              Rollover {result.status.toLowerCase()}
              {result.subject_readiness?.pending_count
                ? ` · ${result.subject_readiness.pending_count} subject${result.subject_readiness.pending_count === 1 ? '' : 's'} awaiting setup`
                : ' · subject setup ready'}
            </h2>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {result.items.map((item) => (
                <div key={item.id} className="rounded-lg border border-gray-200 p-3 text-sm">
                  <div className="font-medium">
                    {item.plan.source_cohort?.name ?? `${item.plan.destination?.level} intake`} ·{' '}
                    {item.status.toLowerCase()}
                  </div>
                  <p className="mt-1 text-gray-600">{resultMessage(item)}</p>
                </div>
              ))}
            </div>
            <PendingSubjectSetupPanel destinationYear={destinationYear} />
          </section>
        ) : null}

        {!result && step === 'PROGRESSION' ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="space-y-4">
              <label className="block rounded-xl border border-gray-200 bg-white p-4 text-sm font-medium text-gray-800">
                Source academic year
                <select
                  aria-label="Source academic year"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
                  value={request.source_academic_year_id || ''}
                  disabled={busy}
                  onChange={(event) => {
                    setPreview(null);
                    setIntakeConfirmed(false);
                    initialReviewStarted.current = false;
                    markRequest(() => ({
                      source_academic_year_id: Number(event.target.value),
                      group_defaults: [],
                      cohort_plans: [],
                      intake_cohorts: [],
                    }));
                  }}
                >
                  <option value="">Select source year</option>
                  {sourceOptions.map((year) => (
                    <option key={year.id} value={year.id}>
                      {year.name}
                    </option>
                  ))}
                </select>
              </label>

              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">Progression defaults</h2>
                    <p className="text-sm text-gray-600">
                      Apply a default once, then review only exceptions. Existing exceptions and
                      manual cohort mappings are preserved.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy || totalEligibleForPromotion === 0}
                    onClick={applyPromotionToEligibleGroups}
                  >
                    Apply promotion to {totalEligibleForPromotion} eligible learners
                  </Button>
                </div>
                {!preview ? (
                  <div className="mt-4 flex items-center gap-3 text-sm text-gray-600">
                    <span>
                      {transition.reviewing
                        ? 'Loading curriculum progression rules…'
                        : 'Progression rules are not loaded.'}
                    </span>
                    {!transition.reviewing ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          initialReviewStarted.current = true;
                          void review();
                        }}
                      >
                        Retry progression review
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <div className="mt-4 space-y-3">
                  {groups.map(([key, items]) => {
                    const first = items[0];
                    const learnerCount = items.reduce(
                      (total, item) => total + item.learner_summary.total,
                      0,
                    );
                    const currentDefault = request.group_defaults?.find((row) =>
                      row.source_cohort_ids.some((id) =>
                        items.some((item) => item.source_cohort?.id === id),
                      ),
                    )?.decision;
                    const terminal = first.kind === 'TERMINAL';
                    const resolvedConfiguration =
                      first.curriculum_preview?.configuration_resolution?.resolved_configuration ??
                      first.destination?.curriculum_configuration ??
                      {};
                    const configurationValue =
                      groupConfigurations[key] ??
                      (Object.keys(resolvedConfiguration).length
                        ? toRegistryConfiguration(resolvedConfiguration)
                        : EMPTY_CONFIGURATION);
                    const resolvedSummary = configurationSummary(first);
                    const hasConfigurationBlocker = items.some((item) =>
                      item.blocking_conflicts.some((conflict) =>
                        /pathway|track|combination|configuration/.test(conflict.code),
                      ),
                    );
                    const showConfiguration =
                      !terminal && (expandedConfigurations.has(key) || hasConfigurationBlocker);
                    return (
                      <div key={key} className="rounded-lg border border-gray-200">
                        <div className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_10rem_11rem_auto] md:items-center">
                          <div>
                            <div className="font-medium text-gray-900">
                              {first.source_cohort?.level} · {items.length} stream
                              {items.length === 1 ? '' : 's'} →{' '}
                              {terminal
                                ? 'Terminal level'
                                : first.destination?.level || 'Unresolved destination'}
                            </div>
                            {reviewIsCurrent ? (
                              <p className="text-xs text-gray-600">
                                {learnerCount} learner{learnerCount === 1 ? '' : 's'} ·{' '}
                                {
                                  items.filter(
                                    (item) => item.structure_carry?.decision !== 'DO_NOT_CARRY',
                                  ).length
                                }{' '}
                                structure(s) proposed for carry
                              </p>
                            ) : (
                              <p className="text-xs text-amber-900">Counts need review</p>
                            )}
                            {resolvedSummary ? (
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-blue-900">
                                <span>{resolvedSummary}</span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setExpandedConfigurations((current) => {
                                      const next = new Set(current);
                                      if (next.has(key)) next.delete(key);
                                      else next.add(key);
                                      return next;
                                    })
                                  }
                                >
                                  {expandedConfigurations.has(key) ? 'Keep inherited' : 'Change'}
                                </Button>
                              </div>
                            ) : null}
                          </div>
                          <select
                            aria-label={`Default action for ${first.source_cohort?.level}`}
                            id={`progression-default-${first.source_cohort?.id}`}
                            className="rounded-md border border-gray-300 px-2 py-2 text-sm"
                            value={currentDefault ?? ''}
                            onChange={(event) =>
                              event.target.value &&
                              applyGroupDefault(
                                items,
                                event.target.value as YearTransitionLearnerDecision,
                              )
                            }
                          >
                            <option value="">No default</option>
                            {!terminal ? <option value="PROMOTE">Promote eligible</option> : null}
                            {terminal ? (
                              <>
                                <option value="COMPLETE">Complete</option>
                                <option value="EXIT">Exit</option>
                              </>
                            ) : null}
                            <option value="EXCLUDE">Exclude</option>
                          </select>
                          <span
                            className={`rounded px-2 py-1 text-center text-xs ${!reviewIsCurrent || first.blocking_conflicts.length ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}
                          >
                            {!reviewIsCurrent
                              ? 'Review changes'
                              : first.blocking_conflicts.length
                                ? `${first.blocking_conflicts.length} blocker(s)`
                                : 'Ready after review'}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-expanded={expandedGroups.has(key)}
                            onClick={() =>
                              setExpandedGroups((current) => {
                                const next = new Set(current);
                                if (next.has(key)) next.delete(key);
                                else next.add(key);
                                return next;
                              })
                            }
                          >
                            {expandedGroups.has(key) ? 'Hide streams' : 'Inspect streams'}
                          </Button>
                        </div>
                        {showConfiguration ? (
                          <div className="border-t border-blue-100 bg-blue-50 p-3">
                            {hasConfigurationBlocker ? (
                              <p className="mb-2 text-sm text-amber-900">
                                Resolve the pathway configuration blocker for this group before
                                continuing.
                              </p>
                            ) : null}
                            {renderCohortRolloverConfiguration({
                              curriculumType,
                              destinationLevel: first.destination?.level ?? '',
                              value: configurationValue,
                              disabled: busy,
                              onChange: (value) =>
                                setGroupConfigurations((current) => ({
                                  ...current,
                                  [key]: value,
                                })),
                            })}
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="mt-2"
                              onClick={() =>
                                markRequest((current) =>
                                  applyConfigurationToTransitionGroup(
                                    current,
                                    items,
                                    configurationValue,
                                  ),
                                )
                              }
                            >
                              Apply configuration to compatible unmodified cohorts
                            </Button>
                          </div>
                        ) : null}
                        {expandedGroups.has(key) ? (
                          <div className="border-t border-gray-200 bg-gray-50 p-3">
                            <div className="space-y-2">
                              {items.map((item) => {
                                const editable = cohortRequest(item);
                                return (
                                  <div
                                    key={item.item_key}
                                    className="rounded-lg border border-gray-200 bg-white p-3"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-medium">
                                        {item.source_cohort?.stream || 'No stream'} ·{' '}
                                        {item.learner_summary.total} learners
                                      </span>
                                      {!terminal ? (
                                        <label className="flex items-center gap-2 text-sm">
                                          <input
                                            type="checkbox"
                                            aria-label={`Carry structure for ${item.source_cohort?.name}`}
                                            checked={editable.carry_structure !== false}
                                            onChange={(event) =>
                                              updateCohort(item, (current) => ({
                                                ...current,
                                                carry_structure: event.target.checked,
                                              }))
                                            }
                                          />{' '}
                                          Carry cohort structure
                                        </label>
                                      ) : (
                                        <span className="text-xs text-amber-800">
                                          Requires explicit completion, exit, repeat, or exclusion
                                          default
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                      <select
                                        aria-label={`Cohort default for ${item.source_cohort?.name}`}
                                        className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                                        value={editable.learner_default_decision ?? ''}
                                        onChange={(event) =>
                                          updateCohort(item, (current) => ({
                                            ...current,
                                            learner_default_decision: event.target.value
                                              ? (event.target
                                                  .value as YearTransitionLearnerDecision)
                                              : undefined,
                                          }))
                                        }
                                      >
                                        <option value="">Use group default</option>
                                        {!terminal ? (
                                          <option value="PROMOTE">Promote eligible</option>
                                        ) : null}
                                        {terminal ? (
                                          <>
                                            <option value="COMPLETE">Complete</option>
                                            <option value="EXIT">Exit</option>
                                          </>
                                        ) : null}
                                        <option value="EXCLUDE">Exclude</option>
                                      </select>
                                      {!terminal ? (
                                        <>
                                          <input
                                            aria-label={`Destination level for ${item.source_cohort?.name}`}
                                            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                                            value={editable.destination_level ?? ''}
                                            onChange={(event) =>
                                              updateCohort(item, (current) => ({
                                                ...current,
                                                destination_level: event.target.value,
                                              }))
                                            }
                                          />
                                          <input
                                            aria-label={`Destination stream for ${item.source_cohort?.name}`}
                                            className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                                            value={editable.destination_stream ?? ''}
                                            onChange={(event) =>
                                              updateCohort(item, (current) => ({
                                                ...current,
                                                destination_stream: event.target.value,
                                              }))
                                            }
                                          />
                                        </>
                                      ) : null}
                                    </div>
                                    {!terminal ? (
                                      <label className="mt-2 block text-sm">
                                        Existing compatible destination
                                        <select
                                          aria-label={`Existing destination for ${item.source_cohort?.name}`}
                                          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5"
                                          value={editable.destination_cohort_id ?? ''}
                                          onChange={(event) =>
                                            updateCohort(item, (current) => ({
                                              ...current,
                                              destination_cohort_id: event.target.value
                                                ? Number(event.target.value)
                                                : undefined,
                                            }))
                                          }
                                        >
                                          <option value="">Create from reviewed rollover</option>
                                          {destinationCohorts
                                            .filter(
                                              (cohort) =>
                                                cohort.level === editable.destination_level &&
                                                (cohort.stream ?? '') ===
                                                  (editable.destination_stream ?? ''),
                                            )
                                            .map((cohort) => (
                                              <option key={cohort.id} value={cohort.id}>
                                                {cohort.name}
                                              </option>
                                            ))}
                                        </select>
                                      </label>
                                    ) : null}
                                    {editable.destination_cohort_id ? (
                                      <label className="mt-2 flex items-start gap-2 text-sm">
                                        <input
                                          type="checkbox"
                                          checked={Boolean(editable.reconcile_existing_rollover)}
                                          onChange={(event) =>
                                            updateCohort(item, (current) => ({
                                              ...current,
                                              reconcile_existing_rollover: event.target.checked,
                                            }))
                                          }
                                        />{' '}
                                        Reconcile reviewed learners into this existing destination.
                                      </label>
                                    ) : null}
                                    {item.curriculum_preview?.incompatible_subjects?.length ? (
                                      <div
                                        id={`subject-review-${item.source_cohort?.id}`}
                                        tabIndex={-1}
                                        className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
                                      >
                                        <p className="font-medium">
                                          Subjects requiring curriculum review
                                        </p>
                                        <ul className="mt-1 list-disc pl-5">
                                          {item.curriculum_preview.incompatible_subjects.map(
                                            (subject, subjectIndex) => (
                                              <li
                                                key={
                                                  subject.cohort_subject_id ??
                                                  `${subject.subject_name ?? 'subject'}:${subjectIndex}`
                                                }
                                              >
                                                {subject.subject_name ?? 'Subject'}:{' '}
                                                {subject.message ?? subject.reason}
                                              </li>
                                            ),
                                          )}
                                        </ul>
                                        {item.curriculum_preview.incompatible_subjects.some(
                                          (subject) =>
                                            ['POLICY_INCOMPLETE', 'POLICY_CONFLICT'].includes(
                                              subject.destination_identity?.status ?? '',
                                            ),
                                        ) ? (
                                          <p className="mt-2 font-medium">
                                            Curriculum rule needs checking. Ask your curriculum
                                            administrator to review the subject policy before
                                            continuing.
                                          </p>
                                        ) : (
                                          <label className="mt-2 flex items-start gap-2">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(editable.confirm_subjects)}
                                              onChange={(event) =>
                                                updateCohort(item, (current) => ({
                                                  ...current,
                                                  confirm_subjects: event.target.checked,
                                                }))
                                              }
                                            />{' '}
                                            Confirm these reviewed subjects will not continue.
                                          </label>
                                        )}
                                      </div>
                                    ) : null}
                                    {item.curriculum_preview?.pending_registration_subjects
                                      ?.length ? (
                                      <div
                                        id={`subject-pending-${item.source_cohort?.id}`}
                                        tabIndex={-1}
                                        className="mt-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950"
                                      >
                                        <p className="font-medium">
                                          {
                                            item.curriculum_preview.pending_registration_subjects
                                              .length
                                          }{' '}
                                          compatible destination subject(s) still need workspace
                                          registration.
                                        </p>
                                        <details className="mt-1">
                                          <summary className="cursor-pointer">
                                            Show pending subject details
                                          </summary>
                                          <ul className="mt-1 list-disc pl-5">
                                            {item.curriculum_preview.pending_registration_subjects.map(
                                              (subject) => (
                                                <li key={subject.cohort_subject_id}>
                                                  {subject.policy_label ??
                                                    subject.destination_subject_name ??
                                                    subject.subject_name}
                                                  {' · '}
                                                  {subject.reviewed_learner_ids?.length ?? 0}{' '}
                                                  learner(s)
                                                  {' · '}
                                                  {subject.reviewed_teacher_ids?.length ?? 0}{' '}
                                                  eligible source teacher(s)
                                                </li>
                                              ),
                                            )}
                                          </ul>
                                        </details>
                                        <label className="mt-2 flex items-start gap-2">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(editable.confirm_pending_subjects)}
                                            onChange={(event) =>
                                              updateCohort(item, (current) => ({
                                                ...current,
                                                confirm_pending_subjects: event.target.checked,
                                              }))
                                            }
                                          />{' '}
                                          Continue progression and keep this subject setup pending
                                          until registration is complete.
                                        </label>
                                      </div>
                                    ) : null}
                                    {item.assignment_preview?.candidate_assignments.length &&
                                    editable.destination_cohort_id ? (
                                      <label
                                        id={`teacher-review-${item.source_cohort?.id}`}
                                        tabIndex={-1}
                                        className="mt-2 flex items-start gap-2 text-sm text-blue-900"
                                      >
                                        <input
                                          type="checkbox"
                                          aria-label={`Confirm teacher inheritance for ${item.source_cohort?.name}`}
                                          checked={Boolean(editable.confirm_teacher_inheritance)}
                                          onChange={(event) =>
                                            updateCohort(item, (current) => ({
                                              ...current,
                                              confirm_teacher_inheritance: event.target.checked,
                                            }))
                                          }
                                        />{' '}
                                        Inherit eligible teachers only into reviewed vacant targets;
                                        preserve existing staffing and explicit removals.
                                      </label>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">New intake</h2>
                    <p className="text-sm text-gray-600">
                      Select the curriculum entry level and adjust reviewed stream names. New
                      cohorts start with zero learners and no inherited teachers.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        markRequest((current) => ({
                          ...current,
                          intake_cohorts: [
                            ...(current.intake_cohorts ?? []),
                            { level: '', stream: '' },
                          ],
                        }))
                      }
                    >
                      Adjust streams
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!sourceItems.length}
                      onClick={() =>
                        markRequest((current) => ({
                          ...current,
                          intake_cohorts: sourceItems.map((item) => ({
                            level: item.source_cohort?.level ?? '',
                            stream: item.source_cohort?.stream ?? '',
                          })),
                        }))
                      }
                    >
                      Reuse reviewed source stream names
                    </Button>
                  </div>
                </div>
                {(request.intake_cohorts ?? []).map((intake, index) => {
                  const existing = destinationCohorts.find(
                    (cohort) => cohort.id === intake.destination_cohort_id,
                  );
                  return (
                    <div
                      key={`${index}-${intake.stream}`}
                      className="mt-3 rounded-lg border border-gray-200 p-3"
                    >
                      <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                        <input
                          aria-label={`Intake ${index + 1} level`}
                          placeholder="Administrator-selected entry level"
                          className="rounded-md border border-gray-300 px-3 py-2"
                          value={intake.level}
                          onChange={(event) =>
                            markRequest((current) => ({
                              ...current,
                              intake_cohorts: current.intake_cohorts?.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, level: event.target.value } : row,
                              ),
                            }))
                          }
                        />
                        <input
                          aria-label={`Intake ${index + 1} stream`}
                          placeholder="Stream name"
                          className="rounded-md border border-gray-300 px-3 py-2"
                          value={intake.stream ?? ''}
                          onChange={(event) =>
                            markRequest((current) => ({
                              ...current,
                              intake_cohorts: current.intake_cohorts?.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, stream: event.target.value } : row,
                              ),
                            }))
                          }
                        />
                        <Button
                          variant="ghost"
                          onClick={() =>
                            markRequest((current) => ({
                              ...current,
                              intake_cohorts: current.intake_cohorts?.filter(
                                (_, rowIndex) => rowIndex !== index,
                              ),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                      <select
                        aria-label={`Intake ${index + 1} existing cohort`}
                        className="mt-2 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                        value={intake.destination_cohort_id ?? ''}
                        onChange={(event) =>
                          markRequest((current) => ({
                            ...current,
                            intake_cohorts: current.intake_cohorts?.map((row, rowIndex) =>
                              rowIndex === index
                                ? {
                                    ...row,
                                    destination_cohort_id: event.target.value
                                      ? Number(event.target.value)
                                      : undefined,
                                    reconcile_existing: Boolean(event.target.value),
                                  }
                                : row,
                            ),
                          }))
                        }
                      >
                        <option value="">Create new zero-learner cohort</option>
                        {destinationCohorts
                          .filter(
                            (cohort) =>
                              cohort.level === intake.level &&
                              (cohort.stream ?? '') === (intake.stream ?? ''),
                          )
                          .map((cohort) => (
                            <option key={cohort.id} value={cohort.id}>
                              Reconcile {cohort.name} · {cohort.students_count} actual learners
                            </option>
                          ))}
                      </select>
                      {existing ? (
                        <p className="mt-2 text-sm text-blue-900">
                          Existing intake has {existing.students_count} learner
                          {existing.students_count === 1 ? '' : 's'}; those learners are preserved.
                        </p>
                      ) : null}
                      <fieldset className="mt-2">
                        <legend className="text-sm font-medium">Subject configuration</legend>
                        {subjectsLoading ? (
                          <p className="text-sm text-gray-500">Loading subjects…</p>
                        ) : (
                          <div className="mt-1 grid gap-1 sm:grid-cols-2">
                            {curriculumSubjects.map((subject) => (
                              <label key={subject.id} className="flex items-center gap-2 text-sm">
                                <input
                                  type="checkbox"
                                  checked={(intake.subject_ids ?? []).includes(subject.id)}
                                  onChange={(event) =>
                                    markRequest((current) => ({
                                      ...current,
                                      intake_cohorts: current.intake_cohorts?.map(
                                        (row, rowIndex) => {
                                          if (rowIndex !== index) return row;
                                          const ids = new Set(row.subject_ids ?? []);
                                          if (event.target.checked) ids.add(subject.id);
                                          else ids.delete(subject.id);
                                          return { ...row, subject_ids: [...ids] };
                                        },
                                      ),
                                    }))
                                  }
                                />
                                {subject.name}
                              </label>
                            ))}
                          </div>
                        )}
                      </fieldset>
                    </div>
                  );
                })}
                {request.intake_cohorts?.length ? (
                  <label className="mt-3 flex items-start gap-2 text-sm text-blue-950">
                    <input
                      type="checkbox"
                      checked={intakeConfirmed}
                      onChange={(event) => setIntakeConfirmed(event.target.checked)}
                    />{' '}
                    Confirm creation/reconciliation of these {request.intake_cohorts.length} intake
                    cohort(s). New cohorts contain zero learners; occupied existing cohorts retain
                    their actual learners.
                  </label>
                ) : null}
              </section>
            </div>
            <aside className="h-fit rounded-xl border border-gray-200 bg-white p-4 lg:sticky lg:top-0">
              <h2 className="font-semibold text-gray-900">Progression summary</h2>
              {!reviewIsCurrent ? (
                <div className="mt-3 space-y-2 text-sm text-amber-900">
                  <p>You changed the plan. Review changes to update the summary.</p>
                  <button
                    type="button"
                    className="rounded bg-blue-700 px-3 py-2 font-medium text-white"
                    onClick={() => void review()}
                    disabled={busy}
                  >
                    Review changes
                  </button>
                </div>
              ) : (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt>Learners in scope</dt>
                    <dd>{preview?.summary.learners.total ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Promote</dt>
                    <dd>{preview?.summary.learners.PROMOTE ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Exceptions</dt>
                    <dd>{exceptionRows.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Unresolved</dt>
                    <dd>{preview?.summary.learners.unresolved ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Blocking conflicts</dt>
                    <dd>{preview?.summary.blocking_conflicts ?? 0}</dd>
                  </div>
                </dl>
              )}
              <p className="mt-4 text-xs text-gray-600">
                Bulk actions affect only the named groups and never clear individual exceptions or
                manual cohort configuration.
              </p>
            </aside>
          </div>
        ) : null}

        {!result && step === 'EXCEPTIONS' ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="space-y-4">
              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold text-gray-900">Exceptions and learner review</h2>
                <p className="text-sm text-gray-600">
                  Search only when a learner needs a decision different from the applicable default.
                  The full roster is not rendered.
                </p>
                <div className="mt-3 grid gap-2 md:grid-cols-[1fr_12rem_10rem_auto]">
                  <input
                    aria-label="Search learners"
                    placeholder="Name or admission number"
                    className="rounded-md border border-gray-300 px-3 py-2"
                    value={learnerSearch}
                    onChange={(event) => setLearnerSearch(event.target.value)}
                  />
                  <select
                    aria-label="Filter learners by cohort"
                    className="rounded-md border border-gray-300 px-2 py-2"
                    value={learnerCohortFilter}
                    onChange={(event) => setLearnerCohortFilter(event.target.value)}
                  >
                    <option value="">All grades and streams</option>
                    {sourceItems.map((item) => (
                      <option key={item.item_key} value={item.source_cohort?.id}>
                        {item.source_cohort?.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter learners by decision"
                    className="rounded-md border border-gray-300 px-2 py-2"
                    value={learnerDecisionFilter}
                    onChange={(event) => setLearnerDecisionFilter(event.target.value)}
                  >
                    <option value="">All decisions</option>
                    {['PROMOTE', 'REPEAT', 'COMPLETE', 'EXIT', 'EXCLUDE'].map((value) => (
                      <option key={value} value={value}>
                        {value.toLowerCase()}
                      </option>
                    ))}
                  </select>
                  <Button type="button" onClick={() => void loadLearners()} disabled={busy}>
                    {transition.reviewingLearners ? 'Searching…' : 'Review learners'}
                  </Button>
                </div>
                {learnerReview ? (
                  <div className="mt-3 space-y-2">
                    {learnerReview.results.map((learner) => {
                      const terminal =
                        sourceItems.find(
                          (item) => item.source_cohort?.id === learner.source_cohort.id,
                        )?.kind === 'TERMINAL';
                      return (
                        <div
                          key={learner.student_id}
                          className="grid gap-2 rounded-lg border border-gray-200 p-3 md:grid-cols-[minmax(0,1fr)_10rem_auto] md:items-center"
                        >
                          <div>
                            <div className="font-medium">
                              {learner.name} · {learner.admission_number}
                            </div>
                            <p className="text-xs text-gray-600">
                              {learner.source_cohort.name} · applicable default:{' '}
                              {learner.default_decision?.toLowerCase() ?? 'none'}
                            </p>
                          </div>
                          <select
                            aria-label={`Exception decision for ${learner.name}`}
                            className="rounded-md border border-gray-300 px-2 py-2 text-sm"
                            value={
                              selectedExceptionDecision[learner.student_id] ??
                              learner.decision ??
                              ''
                            }
                            onChange={(event) =>
                              setSelectedExceptionDecision((current) => ({
                                ...current,
                                [learner.student_id]: event.target
                                  .value as YearTransitionLearnerDecision,
                              }))
                            }
                          >
                            <option value="">Choose exception</option>
                            {terminal ? (
                              <>
                                <option value="COMPLETE">Complete</option>
                                <option value="EXIT">Exit</option>
                              </>
                            ) : (
                              <option value="PROMOTE">Promote</option>
                            )}
                            <option value="REPEAT">Repeat</option>
                            <option value="EXCLUDE">Exclude</option>
                          </select>
                          {learner.is_exception ? (
                            <Button
                              variant="ghost"
                              onClick={() =>
                                removeException(learner.source_cohort.id, learner.student_id)
                              }
                            >
                              Remove exception
                            </Button>
                          ) : (
                            <Button variant="secondary" onClick={() => addException(learner)}>
                              Add exception
                            </Button>
                          )}
                        </div>
                      );
                    })}
                    <div className="flex justify-between">
                      <Button
                        variant="ghost"
                        disabled={!learnerReview.previous_page || busy}
                        onClick={() => void loadLearners(learnerReview.previous_page ?? 1)}
                      >
                        Previous
                      </Button>
                      <span className="text-sm text-gray-600">
                        Page {learnerReview.page} · {learnerReview.count} matches
                      </span>
                      <Button
                        variant="ghost"
                        disabled={!learnerReview.next_page || busy}
                        onClick={() => void loadLearners(learnerReview.next_page ?? 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </section>
              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-semibold text-gray-900">Current exceptions</h2>
                  {exceptionRows.length ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        markRequest((current) => ({
                          ...current,
                          cohort_plans: current.cohort_plans?.map((cohort) => ({
                            ...cohort,
                            learner_decisions: [],
                          })),
                        }));
                        setLearnerReview((current) =>
                          current
                            ? {
                                ...current,
                                results: current.results.map((learner) => ({
                                  ...learner,
                                  decision: learner.default_decision,
                                  is_exception: false,
                                })),
                              }
                            : current,
                        );
                      }}
                    >
                      Reset all exceptions
                    </Button>
                  ) : null}
                </div>
                {exceptionRows.length ? (
                  <div className="mt-2 space-y-2">
                    {exceptionRows.map((row) => (
                      <div
                        key={`${row.source_cohort_id}-${row.student_id}`}
                        className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-sm"
                      >
                        <span>
                          Learner #{row.student_id} · {row.decision.toLowerCase()}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeException(row.source_cohort_id, row.student_id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-gray-600">
                    No individual exceptions. Applicable group and cohort defaults remain in effect.
                  </p>
                )}
              </section>
              {sourceItems
                .filter((item) =>
                  exceptionRows.some(
                    (row) =>
                      row.source_cohort_id === item.source_cohort?.id && row.decision === 'REPEAT',
                  ),
                )
                .map((item) => {
                  const editable = cohortRequest(item);
                  return (
                    <label
                      key={`repeat-${item.item_key}`}
                      className="block rounded-xl border border-gray-200 bg-white p-4 text-sm font-medium"
                    >
                      Repeat destination for {item.source_cohort?.name}
                      <select
                        aria-label={`Repeat destination for ${item.source_cohort?.name}`}
                        className="mt-2 w-full rounded-md border border-gray-300 px-3 py-2"
                        value={editable.repeat_destination_cohort_id ?? ''}
                        onChange={(event) =>
                          updateCohort(item, (current) => ({
                            ...current,
                            repeat_destination_cohort_id: event.target.value
                              ? Number(event.target.value)
                              : undefined,
                          }))
                        }
                      >
                        <option value="">Choose a same-level destination</option>
                        {destinationCohorts
                          .filter((cohort) => cohort.level === item.source_cohort?.level)
                          .map((cohort) => (
                            <option key={cohort.id} value={cohort.id}>
                              {cohort.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  );
                })}
              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold text-gray-900">Items to review</h2>
                {!reviewIsCurrent ? (
                  <p className="mt-2 text-sm text-amber-900">
                    You changed the plan. Review changes to update the summary.
                  </p>
                ) : null}
                <div className="mt-2 space-y-2">
                  {reviewIssues.map((issue) => (
                    <div
                      key={`${issue.code}:${issue.message}`}
                      className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950"
                    >
                      <span className="font-medium">{issue.names.join(', ')}: </span>
                      {issue.message}
                      {issue.cohortIds.length ? (
                        <button
                          type="button"
                          className="ml-2 underline"
                          onClick={() => {
                            const group = groups.find(([, members]) =>
                              members.some(
                                (member) => member.source_cohort?.id === issue.cohortIds[0],
                              ),
                            );
                            if (group)
                              setExpandedGroups((current) => new Set(current).add(group[0]));
                            setStep('PROGRESSION');
                            window.requestAnimationFrame(() => {
                              const cohortId = issue.cohortIds[0];
                              const target =
                                issue.code === 'rollover_pending_subject_acknowledgment_required'
                                  ? `subject-pending-${cohortId}`
                                  : issue.code === 'rollover_subject_confirmation_required' ||
                                      issue.code === 'rollover_curriculum_policy_review_required'
                                    ? `subject-review-${cohortId}`
                                    : issue.code ===
                                        'destination_teacher_inheritance_review_required'
                                      ? `teacher-review-${cohortId}`
                                      : `progression-default-${group?.[1][0]?.source_cohort?.id}`;
                              const control = document.getElementById(target);
                              control?.scrollIntoView({ block: 'center' });
                              control?.focus();
                            });
                          }}
                        >
                          Open affected controls
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {reviewIsCurrent && preview?.summary.blocking_conflicts === 0 ? (
                    <p className="text-sm text-emerald-800">
                      No blocking curriculum, enrolment, staffing, or decision conflicts.
                    </p>
                  ) : null}
                </div>
              </section>
            </div>
            <aside className="h-fit rounded-xl border border-gray-200 bg-white p-4 lg:sticky lg:top-0">
              <h2 className="font-semibold text-gray-900">Teacher inheritance</h2>
              {!reviewIsCurrent ? (
                <p className="mt-2 text-sm text-amber-900">Summary needs review.</p>
              ) : (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt>Eligible proposed</dt>
                    <dd>{preview?.summary.teachers.proposed ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Destination staffing preserved</dt>
                    <dd>{preview?.summary.teachers.preserved ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Skipped / vacancies preserved</dt>
                    <dd>{preview?.summary.teachers.skipped ?? 0}</dd>
                  </div>
                </dl>
              )}
              <p className="mt-3 text-xs text-gray-600">
                Existing teachers, explicit vacancies/removals, memberships, responsibilities, and
                roles are not replaced by defaults.
              </p>
            </aside>
          </div>
        ) : null}

        {!result && step === 'CONFIRM' && preview ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="space-y-4">
              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold text-gray-900">Reviewed transition summary</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ['Cohorts carried', preview.summary.cohorts.carried],
                    ['Cohorts created', preview.summary.cohorts.created],
                    ['Cohorts reconciled', preview.summary.cohorts.reconciled],
                    ['Cohorts skipped', preview.summary.cohorts.skipped],
                    ['Intake cohorts', preview.summary.cohorts.intake],
                    ['Promoted', preview.summary.learners.PROMOTE],
                    ['Repeating', preview.summary.learners.REPEAT],
                    ['Completing', preview.summary.learners.COMPLETE],
                    ['Exiting', preview.summary.learners.EXIT],
                    ['Excluded', preview.summary.learners.EXCLUDE],
                    ['Teachers proposed', preview.summary.teachers.proposed],
                    ['Staffing preserved', preview.summary.teachers.preserved],
                    [
                      'Subjects awaiting registration',
                      preview.items.reduce(
                        (total, item) =>
                          total +
                          (item.curriculum_preview?.pending_registration_subjects?.length ?? 0),
                        0,
                      ),
                    ],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-lg bg-gray-50 p-3">
                      <div className="text-xs text-gray-600">{label}</div>
                      <div className="text-xl font-semibold text-gray-900">{value}</div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="font-semibold text-gray-900">Grade and cohort details</h2>
                <div className="mt-2 space-y-2">
                  {preview.items.map((item) => (
                    <details key={item.item_key} className="rounded-lg border border-gray-200 p-3">
                      <summary className="cursor-pointer font-medium">
                        {item.source_cohort?.name ?? `${item.destination?.level} intake`} ·{' '}
                        {item.learner_summary?.total ?? 0} learners
                      </summary>
                      <p className="mt-2 text-sm text-gray-600">
                        Structure: {item.structure_carry?.decision?.toLowerCase() ?? 'intake'} ·
                        blockers: {item.blocking_conflicts.length} · teacher candidates:{' '}
                        {item.assignment_preview?.candidate_assignments.length ?? 0}
                      </p>
                      {item.curriculum_preview?.pending_registration_subjects?.length ? (
                        <div className="mt-2 rounded-md bg-blue-50 p-2 text-sm text-blue-950">
                          <p className="font-medium">
                            Progression completes; subject setup remains pending.
                          </p>
                          <ul className="mt-1 list-disc pl-5">
                            {item.curriculum_preview.pending_registration_subjects.map(
                              (subject) => (
                                <li key={subject.cohort_subject_id}>
                                  {subject.policy_label ??
                                    subject.destination_subject_name ??
                                    subject.subject_name}{' '}
                                  · {subject.reviewed_learner_ids?.length ?? 0} affected learner(s)
                                  · {subject.reviewed_teacher_ids?.length ?? 0} eligible source
                                  teacher(s)
                                </li>
                              ),
                            )}
                          </ul>
                        </div>
                      ) : null}
                      {item.curriculum_preview?.incompatible_subjects?.length ? (
                        <div className="mt-2 rounded-md bg-amber-50 p-2 text-sm text-amber-950">
                          <p className="font-medium">Subjects needing curriculum review</p>
                          <ul className="mt-1 list-disc pl-5">
                            {item.curriculum_preview.incompatible_subjects.map(
                              (subject, subjectIndex) => (
                                <li
                                  key={
                                    subject.cohort_subject_id ??
                                    `${subject.subject_name ?? 'subject'}:${subjectIndex}`
                                  }
                                >
                                  {subject.subject_name ?? 'Subject'}:{' '}
                                  {subject.message ?? subject.reason}
                                </li>
                              ),
                            )}
                          </ul>
                        </div>
                      ) : null}
                    </details>
                  ))}
                </div>
              </section>
              <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
                <p>
                  Effective {preview.effective_date} in{' '}
                  {preview.mode === 'CURRENT_TRANSITION' ? 'current' : 'future preparation'} mode.
                </p>
                <p className="mt-2 font-medium">
                  Terms, calendars, historical teaching records, user roles, memberships,
                  permissions, and responsibilities remain unchanged.
                </p>
              </section>
              {preview.summary.blocking_conflicts ? (
                <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  Execution is disabled because {preview.summary.blocking_conflicts} blocking
                  conflict(s) remain. Go back to review them.
                </section>
              ) : null}
            </div>
            <aside className="h-fit rounded-xl border border-gray-200 bg-white p-4 lg:sticky lg:top-0">
              <h2 className="font-semibold text-gray-900">Final confirmation</h2>
              <p className="mt-2 text-sm text-gray-600">
                This summary reflects the last reviewed plan. Review again if learner or school
                details change.
              </p>
              <label className="mt-4 flex items-start gap-2 text-sm text-gray-900">
                <input
                  type="checkbox"
                  checked={finalConfirmed}
                  onChange={(event) => setFinalConfirmed(event.target.checked)}
                />{' '}
                I confirm this reviewed group plan and its listed individual exceptions.
              </label>
            </aside>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
