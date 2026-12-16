'use client';
import { useClassroomDraft } from '@/app/core/drafts/classroomDraft';
import { useSemanticPageTitle } from '@/app/core/pageIdentity/PageTitleProvider';

import {
  captureWorkspaceAuthority,
  isWorkspaceAuthorityCurrent,
} from '@/app/core/runtime/workspaceGeneration';
import { resolveErrorMessage } from '@/app/core/errors';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { parseAppDestination } from '@/app/core/auth/navigation';
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { Badge } from '@/app/components/ui/Badge';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { ErrorState } from '@/app/components/ui/ErrorState';
import { Input } from '@/app/components/ui/Input';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import { cohortSubjectAPI } from '@/app/core/api/academic';
import { schemesAPI } from '@/app/core/api/schemes';
import { useAssistantPageContext } from '@/app/core/components/assistant/useAssistantPageContext';
import { instructorsAPI } from '@/app/core/api/instructors';
import {
  useAcademicLifecycleContext,
  useTermCalendarEvents,
  useCurricula,
  useSubjects,
} from '@/app/core/hooks/useAcademic';
import {
  useGenerateScheme,
  useSchemeSubjectStrands,
  useSchemePlanningTerms,
  useSchemeCapacity,
} from '@/app/core/hooks/useSchemes';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { isSelfManagedTeachingAdmin } from '@/app/core/lib/workspaces';
import { pollGenerationJob } from '@/app/core/lib/pollGenerationJob';
import type { PaginatedResponse } from '@/app/core/types/api';
import type { CohortSubject, Curriculum, Subject, Term } from '@/app/core/types/academic';
import { useAuth } from '@/app/context/AuthContext';
import type {
  CompatibleCohortSubject,
  CurriculumRangeInput,
  GenerateSchemePayload,
} from '@/app/core/types/schemes';
import {
  buildDefaultSchemeTitle,
  buildSchemeTermCalendarSetupHref,
  buildSchemeWeeksFromTermCalendar,
  calculateTermWeekCount,
  flattenSubjectStrands,
  formatDateRange,
  getSchemeWeekTypeLabel,
  resolveSchemeTermCalendarState,
  validateCreateSchemeStep,
  type CreateSchemeStep,
  type CreateSchemeValidationFailure,
  type CreateSchemeValidationResult,
  type CreateSchemeValidationTarget,
} from '@/app/plugins/schemes/lib/workflow';
import {
  resolveSchemeTerm,
  resolveSchemeContext,
  schemeContextLabel,
} from '@/app/plugins/schemes/lib/adaptive';
import { SchemeCapacitySummary } from './SchemeCapacitySummary';
import { SchemePacingReview } from './SchemePacingReview';
import type { SchemePacingPlan } from '@/app/core/types/schemes';
import { CarryForwardSuggestions } from './CarryForwardSuggestions';
import { ContentSequenceEditor } from './ContentSequenceEditor';
import type { SchemeContentSequenceEntry } from '@/app/core/types/schemes';

interface TeachingContextOption {
  cohortSubjectId: number;
  cohortName: string;
  subjectId: number;
  subjectName: string;
  curriculumId: number | null;
  curriculumName: string;
  curriculumType: string;
  academicYearId: number | null;
  academicYearName: string | null;
  levelLabel: string;
}

const REFLECTION_NOTICE =
  'Lesson reflections will be auto-filled from lesson reflections recorded after taught outcomes or learner performance evidence.';
const NO_REGISTERED_STRAND_RANGE_MESSAGE =
  "No strand range is registered for this class subject yet. Register the subject's sub-strands in curriculum setup before generating a scheme.";
const TERM_SETUP_INCOMPLETE_MESSAGE =
  'Your admin needs to complete the term calendar before schemes can be generated.';
export const SELF_MANAGED_TERM_SETUP_INCOMPLETE_MESSAGE =
  'Complete or review your term calendar before generating this scheme.';
const ADMIN_TERM_SETUP_MESSAGE =
  'Complete the term calendar in term setup before generating schemes of work.';
const STEP_ERROR_ID = 'create-scheme-step-error';
const CREATE_SCHEME_TARGET_ELEMENT_IDS: Record<CreateSchemeValidationTarget, string> = {
  curriculum: 'create-scheme-curriculum',
  subject: 'create-scheme-subject',
  level: 'create-scheme-level',
  'cohort-subject': 'create-scheme-cohort-subject',
  streams: 'create-scheme-streams',
  'term-status': 'create-scheme-term-status',
  title: 'create-scheme-title',
  'term-calendar': 'create-scheme-term-calendar-status',
  'lessons-per-week': 'create-scheme-lessons-per-week',
  'weekly-load-confirmation': 'create-scheme-weekly-load-confirmation',
  'lesson-duration': 'create-scheme-lesson-duration',
  'strand-range-status': 'create-scheme-strand-range-status',
  'start-strand': 'create-scheme-start-strand',
  'start-substrand': 'create-scheme-start-substrand',
  'end-strand': 'create-scheme-end-strand',
  'end-substrand': 'create-scheme-end-substrand',
  'generation-status': 'create-scheme-generation-status',
};

export function getSchemeTermCalendarSetupMessage(params: {
  selectedTerm: Pick<Term, 'configuration_state' | 'configuration_locked_reason'> | null;
  selfManagedTeachingAdmin: boolean;
  isTeachingActor: boolean;
}): string | null {
  if (!params.selectedTerm) {
    return null;
  }
  if (params.selectedTerm.configuration_state === 'SETUP_LOCKED') {
    return null;
  }
  if (params.selectedTerm.configuration_state === 'HISTORICAL_LOCKED') {
    return params.selectedTerm.configuration_locked_reason ?? 'Historical terms stay read-only.';
  }
  if (params.selfManagedTeachingAdmin) {
    return SELF_MANAGED_TERM_SETUP_INCOMPLETE_MESSAGE;
  }
  return params.isTeachingActor ? TERM_SETUP_INCOMPLETE_MESSAGE : ADMIN_TERM_SETUP_MESSAGE;
}

function unwrapCohortSubjects(
  data: CohortSubject[] | PaginatedResponse<CohortSubject>,
): CohortSubject[] {
  return Array.isArray(data) ? data : (data.results ?? []);
}

function StepMarker({
  currentStep,
  step,
  title,
}: {
  currentStep: number;
  step: number;
  title: string;
}) {
  const complete = currentStep > step;
  const active = currentStep === step;

  return (
    <div className="flex items-center gap-3 rounded-lg border theme-border px-4 py-3">
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
          complete
            ? 'bg-green-600 text-white'
            : active
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-600'
        }`}
      >
        {complete ? <CheckCircle2 className="h-4 w-4" /> : step}
      </div>
      <div>
        <p className="text-sm font-medium theme-text">{title}</p>
        <p className="text-xs theme-subtle">Step {step}</p>
      </div>
    </div>
  );
}

function parseIntegerInput(value: string): number | null {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

function focusValidationTarget(target: CreateSchemeValidationTarget) {
  const element = document.getElementById(CREATE_SCHEME_TARGET_ELEMENT_IDS[target]);
  if (!element) {
    return;
  }

  element.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
  });

  if (element instanceof HTMLElement) {
    element.focus({ preventScroll: true });
  }
}

interface SchemeWizardDraft {
  currentStep: CreateSchemeStep;
  selectedCurriculumId: string;
  selectedAcademicYearId: string;
  selectedSubjectId: string;
  selectedLevelLabel: string;
  selectedCohortSubjectId: string;
  selectedApplicationIds: number[];
  selectedTeacherId: string;
  title: string;
  titleTouched: boolean;
  lessonsPerWeek: string;
  lessonDurationMinutes: string;
  weeklyTeachingLoadConfirmed: boolean;
  startStrandId: string;
  startSubStrandId: string;
  endStrandId: string;
  endSubStrandId: string;
  rangeTouched: boolean;
  contentSequence: SchemeContentSequenceEntry[];
  termChoice: { context: number | null; value: string } | null;
  capacityPolicy?: import('@/app/core/types/schemes').SchemeCapacityPolicy;
  pacingPlan: SchemePacingPlan | null;
  planFingerprint: string;
  sequenceRangeFingerprint?: string;
  planAccepted: boolean;
  acceptedJobId: string;
}
export function CreateSchemePage() {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const query = useSearchParams();
  const draftIdentity = [
    query.get('draft'),
    query.get('cohort_subject'),
    query.get('term') ?? query.get('term_id'),
  ].join(':');
  return (
    <SchemeDraftBoundary
      key={`${activeOrg?.id}-${user?.id}-${workspaceGeneration}:${draftIdentity}`}
    />
  );
}
function SchemeDraftBoundary() {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const search = useSearchParams();
  const draftKey = `create:${search.get('draft') ?? 'default'}:${search.get('cohort_subject') ?? ''}:${search.get('term') ?? search.get('term_id') ?? ''}`;
  const draft = useClassroomDraft({
    scope:
      user?.id && activeOrg?.id
        ? {
            userId: user.id,
            organizationId: activeOrg.id,
            domain: 'scheme-creation',
            recordId: draftKey,
          }
        : null,
    enabled: Boolean(user?.id && activeOrg?.id),
    workspaceGeneration,
    validate: useCallback((payload) => {
      const value = payload.rows.wizard?.state?.local;
      if (value === undefined) return true;
      if (!value || typeof value !== 'object') return false;
      const state = value as Partial<SchemeWizardDraft>;
      return (
        [1, 2, 3, 4].includes(state.currentStep ?? 1) &&
        (state.title === undefined || typeof state.title === 'string') &&
        Array.isArray(state.contentSequence ?? []) &&
        (state.contentSequence ?? []).every(
          (entry) => typeof entry.entry_id === 'string' && Number.isInteger(entry.sub_strand_id),
        ) &&
        Array.isArray(state.selectedApplicationIds ?? [])
      );
    }, []),
  });
  if (draft.storageState === 'loading') return <p role="status">Restoring scheme draft...</p>;
  if (draft.storageState === 'unavailable' && !draft.payload.rows.wizard)
    return (
      <div className="space-y-3">
        <ErrorState
          fullScreen={false}
          message={
            draft.storageMessage ??
            'The saved draft could not be restored. It remains on this device.'
          }
        />
        <Button
          type="button"
          onClick={async () => {
            if (!window.confirm('Discard this unreadable scheme draft and start over?')) return;
            try {
              draft.discard();
              await draft.persistSnapshot(draft.snapshot());
            } catch {
              /* Storage state explains recovery. */
            }
          }}
        >
          Discard unreadable draft
        </Button>
      </div>
    );
  return <CreateSchemeWorkflow draft={draft} draftKey={draftKey} />;
}
function CreateSchemeWorkflow({
  draft,
  draftKey,
}: {
  draft: ReturnType<typeof useClassroomDraft>;
  draftKey: string;
}) {
  const initial = useRef(
    draft.payload.rows.wizard?.state?.local as Partial<SchemeWizardDraft> | undefined,
  ).current;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { activeOperatingContext, activeOrg, capabilities, user, workspaceGeneration } = useAuth();
  const teachingSurface =
    activeOperatingContext === 'MY_TEACHING' && Boolean(capabilities.can_teach);
  const selfManagedTeachingAdmin = isSelfManagedTeachingAdmin({
    activeOrg,
    capabilities,
    user,
  });
  const isTeachingActor = teachingSurface || selfManagedTeachingAdmin;
  const isInstitutionalAdmin =
    activeOperatingContext === 'WORKSPACE_MANAGEMENT' && !selfManagedTeachingAdmin;
  const { curricula, loading: curriculaLoading } = useCurricula();
  const { subjects, loading: subjectsLoading } = useSubjects();
  const instructorAccess = useInstructorCohortAccess({
    scope: 'current',
    academicYearId: Number(searchParams.get('academic_year')) || undefined,
  });
  const {
    generateScheme,
    recoverPending,
    hasPendingOperation,
    submitting,
    error: generateError,
    clearError,
  } = useGenerateScheme(draftKey);
  const generationControllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => generationControllerRef.current?.abort(), []);

  const [adminCohortSubjects, setAdminCohortSubjects] = useState<CohortSubject[]>([]);
  const [adminContextLoading, setAdminContextLoading] = useState(false);
  const [adminContextError, setAdminContextError] = useState<string | null>(null);
  const [adminTeachers, setAdminTeachers] = useState<Array<{ id: number; label: string }>>([]);
  const [adminTeachersLoading, setAdminTeachersLoading] = useState(false);
  const [capacityPolicy, setCapacityPolicy] = useState<import('@/app/core/types/schemes').SchemeCapacityPolicy>(initial?.capacityPolicy ?? {});
  const [currentStep, setCurrentStep] = useState<CreateSchemeStep>(initial?.currentStep ?? 1);
  const [stepError, setStepError] = useState<CreateSchemeValidationFailure | null>(null);
  const [validationFocusRequest, setValidationFocusRequest] = useState(0);
  const [generationFocusRequest, setGenerationFocusRequest] = useState(0);

  const [selectedCurriculumId, setSelectedCurriculumId] = useState(
    initial?.selectedCurriculumId ?? '',
  );
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState(
    initial?.selectedAcademicYearId ?? '',
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(initial?.selectedSubjectId ?? '');
  const [selectedLevelLabel, setSelectedLevelLabel] = useState(initial?.selectedLevelLabel ?? '');
  const [selectedCohortSubjectId, setSelectedCohortSubjectId] = useState(
    initial?.selectedCohortSubjectId ?? '',
  );
  const [selectedApplicationIds, setSelectedApplicationIds] = useState<number[]>(
    initial?.selectedApplicationIds ?? [],
  );
  const [compatibleApplicationOptions, setCompatibleApplicationOptions] = useState<
    CompatibleCohortSubject[]
  >([]);
  const [compatibleApplicationsLoading, setCompatibleApplicationsLoading] = useState(false);
  const [compatibleApplicationsError, setCompatibleApplicationsError] = useState<string | null>(
    null,
  );
  const [eligibilityRetry, setEligibilityRetry] = useState(0);
  const eligibilityContextRef = useRef<string | null>(null);
  const restoredEligibility = useRef(Boolean(initial));
  const [selectedTeacherId, setSelectedTeacherId] = useState(initial?.selectedTeacherId ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  useSemanticPageTitle(title.trim() || 'Create Draft Scheme');
  const [titleTouched, setTitleTouched] = useState(initial?.titleTouched ?? false);
  const [lessonsPerWeek, setLessonsPerWeek] = useState(initial?.lessonsPerWeek ?? '1');
  const [lessonDurationMinutes, setLessonDurationMinutes] = useState(
    initial?.lessonDurationMinutes ?? '40',
  );
  const [weeklyTeachingLoadConfirmed, setWeeklyTeachingLoadConfirmed] = useState(
    initial?.weeklyTeachingLoadConfirmed ?? false,
  );

  const [startStrandId, setStartStrandId] = useState(initial?.startStrandId ?? '');
  const [startSubStrandId, setStartSubStrandId] = useState(initial?.startSubStrandId ?? '');
  const [endStrandId, setEndStrandId] = useState(initial?.endStrandId ?? '');
  const [endSubStrandId, setEndSubStrandId] = useState(initial?.endSubStrandId ?? '');
  const [rangeInitializedForKey, setRangeInitializedForKey] = useState<string | null>(null);
  const [rangeTouched, setRangeTouched] = useState(initial?.rangeTouched ?? false);
  const [contentSequence, setContentSequence] = useState<SchemeContentSequenceEntry[]>(
    initial?.contentSequence ?? [],
  );

  const [generationFailure, setGenerationFailure] = useState<string | null>(null);
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);
  const [asyncGenerating, setAsyncGenerating] = useState(false);
  const deepLinkInitialized = useRef(Boolean(initial));
  const safeReturnTo = useMemo(() => {
    const value = searchParams.get('returnTo');
    return parseAppDestination(value);
  }, [searchParams]);

  useEffect(() => {
    if (isTeachingActor || isInstitutionalAdmin) {
      setAdminContextLoading(false);
      setAdminContextError(null);
      setAdminTeachersLoading(false);
      return;
    }

    let active = true;
    setAdminContextLoading(true);
    setAdminTeachersLoading(true);
    cohortSubjectAPI
      .getAll()
      .then((data) => {
        if (!active) {
          return;
        }
        setAdminCohortSubjects(unwrapCohortSubjects(data));
        setAdminContextError(null);
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setAdminCohortSubjects([]);
        setAdminContextError('We could not load the available class subjects.');
      })
      .finally(() => {
        if (!active) {
          return;
        }
        setAdminContextLoading(false);
      });

    instructorsAPI
      .getAll()
      .then((rows) => {
        if (!active) {
          return;
        }
        setAdminTeachers(
          rows.map((teacher) => ({
            id: teacher.id,
            label: teacher.full_name || teacher.email,
          })),
        );
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setAdminTeachers([]);
      })
      .finally(() => {
        if (!active) {
          return;
        }
        setAdminTeachersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isTeachingActor, isInstitutionalAdmin]);

  useEffect(() => {
    if (deepLinkInitialized.current) return;
    const requestedCohortSubjectId = searchParams.get('cohort_subject');

    if (requestedCohortSubjectId) {
      setSelectedCohortSubjectId(requestedCohortSubjectId);
    }
    deepLinkInitialized.current = true;
  }, [searchParams]);

  const activeCurricula = useMemo(
    () => curricula.filter((curriculum) => curriculum.is_active),
    [curricula],
  );

  const subjectById = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  const teacherOptions = useMemo(() => {
    const currentUserOption = user
      ? [
          {
            value: String(user.id),
            label:
              `${user.full_name || `${user.first_name} ${user.last_name}`}`.trim() || user.email,
          },
        ]
      : [];

    const instructorOptions = adminTeachers
      .filter((instructor) => instructor.id !== user?.id)
      .map((instructor) => ({
        value: String(instructor.id),
        label: instructor.label,
      }));

    return [...currentUserOption, ...instructorOptions];
  }, [adminTeachers, user]);

  const contextOptions = useMemo<TeachingContextOption[]>(() => {
    if (isTeachingActor) {
      return instructorAccess.assignments
        .filter(
          (assignment) =>
            typeof assignment.cohort_subject_id === 'number' &&
            assignment.subject_offering_status !== 'DROPPED_HISTORICAL',
        )
        .map((assignment) => ({
          cohortSubjectId: assignment.cohort_subject_id as number,
          cohortName: assignment.cohort_name,
          subjectId: assignment.subject_id,
          subjectName: assignment.subject_name,
          curriculumId: assignment.curriculum_id ?? null,
          curriculumName: assignment.curriculum_name ?? 'Curriculum',
          curriculumType: assignment.curriculum_type,
          academicYearId: assignment.academic_year_id ?? null,
          academicYearName: assignment.academic_year_name ?? assignment.academic_year ?? null,
          levelLabel: assignment.level,
        }));
    }

    return adminCohortSubjects.map((cohortSubject) => {
      const subject = subjectById.get(cohortSubject.subject_id ?? cohortSubject.subject);
      return {
        cohortSubjectId: cohortSubject.id,
        cohortName: cohortSubject.cohort_name,
        subjectId: cohortSubject.subject_id ?? cohortSubject.subject,
        subjectName: cohortSubject.subject_name,
        curriculumId: subject?.curriculum ?? null,
        curriculumName: subject?.curriculum_name ?? cohortSubject.curriculum_name,
        curriculumType: subject?.curriculum_type ?? cohortSubject.curriculum_type,
        academicYearId: cohortSubject.academic_year_id ?? null,
        academicYearName: cohortSubject.academic_year_name ?? null,
        levelLabel: cohortSubject.cohort_level || subject?.level || 'Level',
      };
    });
  }, [adminCohortSubjects, instructorAccess.assignments, isTeachingActor, subjectById]);

  useEffect(() => {
    if (activeCurricula.length === 1 && !selectedCurriculumId) {
      setSelectedCurriculumId(String(activeCurricula[0].id));
    }
  }, [activeCurricula, selectedCurriculumId]);

  useEffect(() => {
    const option = resolveSchemeContext(contextOptions, searchParams.get('cohort_subject'));
    if (isTeachingActor && option && !selectedCohortSubjectId) {
      setSelectedCurriculumId(option.curriculumId ? String(option.curriculumId) : '');
      setSelectedAcademicYearId(option.academicYearId ? String(option.academicYearId) : '');
      setSelectedSubjectId(String(option.subjectId));
      setSelectedLevelLabel(option.levelLabel);
      setSelectedCohortSubjectId(String(option.cohortSubjectId));
    }
  }, [contextOptions, isTeachingActor, selectedCohortSubjectId, searchParams]);

  useEffect(() => {
    if (isTeachingActor && user && !selectedTeacherId) {
      setSelectedTeacherId(String(user.id));
    }
  }, [isTeachingActor, selectedTeacherId, user]);

  const curriculumFilteredContexts = useMemo(
    () =>
      contextOptions.filter(
        (option) =>
          !selectedCurriculumId || String(option.curriculumId ?? '') === selectedCurriculumId,
      ),
    [contextOptions, selectedCurriculumId],
  );

  const levelFilteredContexts = useMemo(
    () =>
      curriculumFilteredContexts.filter(
        (option) =>
          !selectedAcademicYearId || String(option.academicYearId ?? '') === selectedAcademicYearId,
      ),
    [curriculumFilteredContexts, selectedAcademicYearId],
  );

  const gradeFilteredContexts = useMemo(
    () =>
      levelFilteredContexts.filter(
        (option) => !selectedLevelLabel || option.levelLabel === selectedLevelLabel,
      ),
    [levelFilteredContexts, selectedLevelLabel],
  );

  const filteredContextOptions = useMemo(
    () =>
      gradeFilteredContexts.filter(
        (option) => !selectedSubjectId || String(option.subjectId) === selectedSubjectId,
      ),
    [gradeFilteredContexts, selectedSubjectId],
  );

  const selectedContext = useMemo(
    () =>
      filteredContextOptions.find(
        (option) => String(option.cohortSubjectId) === selectedCohortSubjectId,
      ) ??
      contextOptions.find((option) => String(option.cohortSubjectId) === selectedCohortSubjectId) ??
      null,
    [contextOptions, filteredContextOptions, selectedCohortSubjectId],
  );

  useEffect(() => {
    if (!selectedContext) {
      return;
    }

    setSelectedCurriculumId(
      selectedContext.curriculumId ? String(selectedContext.curriculumId) : '',
    );
    setSelectedAcademicYearId(
      selectedContext.academicYearId ? String(selectedContext.academicYearId) : '',
    );
    setSelectedSubjectId(String(selectedContext.subjectId));
    setSelectedLevelLabel(selectedContext.levelLabel);
  }, [selectedContext]);

  useEffect(() => {
    if (
      filteredContextOptions.length > 0 &&
      selectedAcademicYearId &&
      selectedLevelLabel &&
      selectedSubjectId &&
      !selectedCohortSubjectId
    ) {
      const deepLinkedId = Number(searchParams.get('cohort_subject'));
      const origin =
        filteredContextOptions.find((option) => option.cohortSubjectId === deepLinkedId) ??
        [...filteredContextOptions].sort(
          (left, right) => left.cohortSubjectId - right.cohortSubjectId,
        )[0];
      setSelectedCohortSubjectId(String(origin.cohortSubjectId));
    }
  }, [
    filteredContextOptions,
    searchParams,
    selectedAcademicYearId,
    selectedCohortSubjectId,
    selectedLevelLabel,
    selectedSubjectId,
  ]);

  const selectedCurriculum = useMemo<Curriculum | null>(
    () =>
      selectedCurriculumId
        ? (curricula.find((curriculum) => String(curriculum.id) === selectedCurriculumId) ?? null)
        : null,
    [curricula, selectedCurriculumId],
  );

  const resolvedSelectedCohortSubjectId =
    selectedContext?.cohortSubjectId ??
    (selectedCohortSubjectId ? Number(selectedCohortSubjectId) : null);
  const selectedOriginCohortSubjectId = useMemo(() => {
    const deepLinkedId = Number(searchParams.get('cohort_subject'));
    if (selectedApplicationIds.includes(deepLinkedId)) return deepLinkedId;
    return [...selectedApplicationIds].sort((left, right) => left - right)[0] ?? null;
  }, [searchParams, selectedApplicationIds]);

  const {
    data: academicContext,
    isLoading: academicContextLoading,
    error: academicContextError,
  } = useAcademicLifecycleContext({
    cohortSubjectId: resolvedSelectedCohortSubjectId,
    enabled: Boolean(resolvedSelectedCohortSubjectId),
    refetchOnMount: 'always',
  });

  const resolvedSelectedSubjectId =
    selectedContext?.subjectId ?? (selectedSubjectId ? Number(selectedSubjectId) : null);

  const selectedSubject = useMemo<Subject | null>(
    () =>
      resolvedSelectedSubjectId
        ? (subjects.find((subject) => subject.id === resolvedSelectedSubjectId) ?? null)
        : null,
    [resolvedSelectedSubjectId, subjects],
  );

  const selectedSubjectLabel =
    selectedSubject?.name ?? selectedContext?.subjectName ?? 'Not selected';

  const planningTerms = useSchemePlanningTerms(resolvedSelectedCohortSubjectId);
  const [termChoice, setTermChoice] = useState<{ context: number | null; value: string } | null>(
    initial?.termChoice ?? null,
  );
  const requestedTerm =
    termChoice?.context === resolvedSelectedCohortSubjectId
      ? termChoice.value
      : (searchParams.get('term') ?? searchParams.get('term_id'));
  const selectedTerm = resolveSchemeTerm(
    planningTerms.data ?? [],
    requestedTerm,
    academicContext?.mode === 'ACTIVE_TERM' ? (academicContext.term?.id ?? null) : null,
  );
  const eligibilityTermId = selectedTerm?.id ?? null;
  const [eligibilityResolvedKey, setEligibilityResolvedKey] = useState('');
  const requestedContextId = searchParams.get('cohort_subject');
  useEffect(() => {
    if (!resolvedSelectedCohortSubjectId || !eligibilityTermId) {
      setCompatibleApplicationsLoading(false);
      setCompatibleApplicationOptions([]);
      if (!initial) setSelectedApplicationIds([]);
      setCompatibleApplicationsError(null);
      return;
    }

    const key = `${resolvedSelectedCohortSubjectId}:${eligibilityTermId}`;
    if (eligibilityContextRef.current !== key) {
      if (!restoredEligibility.current) setSelectedApplicationIds([]);
      restoredEligibility.current = false;
      setCompatibleApplicationOptions([]);
      eligibilityContextRef.current = key;
    }
    let active = true;
    setCompatibleApplicationsLoading(true);
    setCompatibleApplicationsError(null);
    schemesAPI
      .getGenerationCompatibleCohortSubjects(
        resolvedSelectedCohortSubjectId,
        undefined,
        eligibilityTermId,
      )
      .then((items) => {
        if (!active) return;
        setCompatibleApplicationOptions(items);
        setSelectedApplicationIds((current) => {
          const eligibleIds = new Set(
            items.filter((item) => item.eligible !== false).map((item) => item.id),
          );
          if (current.length > 0) return current;
          const retained = current.filter((id) => eligibleIds.has(id));
          if (retained.length > 0) return retained;
          const deepLinkedId = Number(requestedContextId);
          if (eligibleIds.has(deepLinkedId)) return [deepLinkedId];
          return eligibleIds.has(resolvedSelectedCohortSubjectId)
            ? [resolvedSelectedCohortSubjectId]
            : [];
        });
      })
      .catch((error) => {
        if (!active) return;
        setCompatibleApplicationOptions([]);
        setCompatibleApplicationsError(
          resolveErrorMessage(error, 'Compatible classes could not be loaded.'),
        );
      })
      .finally(() => {
        if (active) {
          setCompatibleApplicationsLoading(false);
          setEligibilityResolvedKey(key);
        }
      });

    return () => {
      active = false;
    };
  }, [
    resolvedSelectedCohortSubjectId,
    eligibilityTermId,
    requestedContextId,
    eligibilityRetry,
    workspaceGeneration,
    activeOrg?.id,
    user?.id,
    initial,
  ]);

  const {
    events: termCalendarEvents,
    loading: termCalendarLoading,
    error: termCalendarError,
  } = useTermCalendarEvents(selectedTerm ? selectedTerm.id : null);

  useEffect(() => {
    if (titleTouched) {
      return;
    }

    const defaultTitle = buildDefaultSchemeTitle({
      subjectName: selectedContext?.subjectName ?? selectedSubject?.name,
      levelLabel: selectedContext?.levelLabel ?? selectedLevelLabel,
      termName: selectedTerm?.name,
      academicYearName: selectedTerm?.academic_year_name,
    });

    if (!defaultTitle) {
      return;
    }

    setTitle(defaultTitle);
  }, [selectedContext, selectedLevelLabel, selectedSubject?.name, selectedTerm, titleTouched]);

  const {
    strands,
    loading: strandsLoading,
    error: strandsError,
  } = useSchemeSubjectStrands(resolvedSelectedCohortSubjectId);

  const flattenedSubStrands = useMemo(
    () => flattenSubjectStrands(strands.filter((strand) => strand.is_operational_source !== false)),
    [strands],
  );
  const strandRangeKey = useMemo(() => {
    if (!resolvedSelectedCohortSubjectId || flattenedSubStrands.length === 0) {
      return null;
    }

    return `${resolvedSelectedCohortSubjectId}:${flattenedSubStrands
      .map((item) => item.subStrandId)
      .join(',')}`;
  }, [flattenedSubStrands, resolvedSelectedCohortSubjectId]);

  const resolveSubStrandIdForStrand = useCallback(
    (strandId: string, edge: 'first' | 'last') => {
      const strand = strands.find((item) => String(item.id) === strandId);
      if (!strand || strand.sub_strands.length === 0) {
        return '';
      }

      const subStrand =
        edge === 'last' ? strand.sub_strands[strand.sub_strands.length - 1] : strand.sub_strands[0];
      return String(subStrand.id);
    },
    [strands],
  );

  useEffect(() => {
    if (!strandRangeKey || flattenedSubStrands.length === 0) {
      return;
    }
    if (initial?.startSubStrandId && rangeInitializedForKey === null) {
      setRangeInitializedForKey(strandRangeKey);
      return;
    }

    if (rangeInitializedForKey === strandRangeKey) {
      return;
    }
    if (rangeTouched) {
      setRangeInitializedForKey(strandRangeKey);
      return;
    }

    const first = flattenedSubStrands[0];
    const last = flattenedSubStrands[flattenedSubStrands.length - 1];
    setStartStrandId(String(first.strandId));
    setStartSubStrandId(String(first.subStrandId));
    setEndStrandId(String(last.strandId));
    setEndSubStrandId(String(last.subStrandId));
    setRangeInitializedForKey(strandRangeKey);
    setRangeTouched(false);
  }, [
    flattenedSubStrands,
    rangeInitializedForKey,
    strandRangeKey,
    initial?.startSubStrandId,
    rangeTouched,
  ]);

  const startStrandOptions = useMemo(
    () =>
      strands
        .filter((strand) => strand.is_operational_source !== false)
        .map((strand) => ({
          value: String(strand.id),
          label: strand.name,
        })),
    [strands],
  );

  const endStrandOptions = startStrandOptions;

  const startSubStrandOptions = useMemo(
    () =>
      strands
        .find((strand) => String(strand.id) === startStrandId)
        ?.sub_strands.map((subStrand) => ({
          value: String(subStrand.id),
          label: subStrand.name,
        })) ?? [],
    [startStrandId, strands],
  );

  const endSubStrandOptions = useMemo(
    () =>
      strands
        .find((strand) => String(strand.id) === endStrandId)
        ?.sub_strands.map((subStrand) => ({
          value: String(subStrand.id),
          label: subStrand.name,
        })) ?? [],
    [endStrandId, strands],
  );

  const termWeekCount = selectedTerm
    ? selectedTerm.week_count ||
      calculateTermWeekCount(selectedTerm.start_date, selectedTerm.end_date)
    : 0;

  const derivedWeeks = useMemo(
    () => (selectedTerm ? buildSchemeWeeksFromTermCalendar(selectedTerm, termCalendarEvents) : []),
    [selectedTerm, termCalendarEvents],
  );

  const exceptionalWeeks = useMemo(
    () => derivedWeeks.filter((week) => week.week_type !== 'TEACHING'),
    [derivedWeeks],
  );

  const termCalendarSetupMessage = useMemo(() => {
    return getSchemeTermCalendarSetupMessage({
      selectedTerm,
      selfManagedTeachingAdmin,
      isTeachingActor: isTeachingActor && !capabilities.can_manage_academic_setup,
    });
  }, [
    capabilities.can_manage_academic_setup,
    isTeachingActor,
    selectedTerm,
    selfManagedTeachingAdmin,
  ]);
  const canManageCalendar = Boolean(capabilities.can_manage_academic_setup);
  const termCalendarState = useMemo(
    () =>
      selectedTerm
        ? resolveSchemeTermCalendarState({
            selectedTerm,
            canManageCalendar,
            selfManagedTeachingAdmin,
            setupMessage: termCalendarSetupMessage,
          })
        : null,
    [canManageCalendar, selectedTerm, selfManagedTeachingAdmin, termCalendarSetupMessage],
  );
  const currentSchemeCreationHref = useMemo(() => {
    const query = searchParams.toString();
    return `${pathname || '/schemes/new'}${query ? `?${query}` : ''}`;
  }, [pathname, searchParams]);
  const termCalendarSetupHref = useMemo(
    () =>
      buildSchemeTermCalendarSetupHref({
        currentSchemeHref: currentSchemeCreationHref,
        selectedTermId: selectedTerm?.id ?? null,
      }),
    [currentSchemeCreationHref, selectedTerm?.id],
  );

  const lessonsPerWeekValue = useMemo(() => parseIntegerInput(lessonsPerWeek), [lessonsPerWeek]);

  const lessonDurationMinutesValue = useMemo(
    () => parseIntegerInput(lessonDurationMinutes),
    [lessonDurationMinutes],
  );

  const capacityQuery = useSchemeCapacity(
    selectedTerm &&
      selectedOriginCohortSubjectId &&
      lessonsPerWeekValue &&
      lessonDurationMinutesValue
      ? {
          term: selectedTerm.id,
          cohort_subject: selectedOriginCohortSubjectId,
          lessons_per_week: lessonsPerWeekValue,
          lesson_duration_minutes: lessonDurationMinutesValue,
          curriculum_range: { capacity_policy: capacityPolicy },
        }
      : null,
  );
  const availableWeekCount =
    capacityQuery.data?.weeks.filter((week) => week.available > 0).length ?? 0;
  const totalPlannedLessons = capacityQuery.data?.capacity ?? 'Review capacity';

  const rangeValidation = useMemo(() => {
    if (!startSubStrandId || !endSubStrandId) {
      return {
        error: 'Choose the first and last topic to cover.',
        warning: null as string | null,
        curriculumRange: null as CurriculumRangeInput | null,
      };
    }

    const start = flattenedSubStrands.find((item) => String(item.subStrandId) === startSubStrandId);
    const end = flattenedSubStrands.find((item) => String(item.subStrandId) === endSubStrandId);

    if (!start || !end) {
      return {
        error: 'The selected strand range could not be resolved.',
        warning: null,
        curriculumRange: null,
      };
    }

    return {
      error: null,
      warning:
        start.order > end.order
          ? 'Your selected end topic appears earlier in the curriculum order. This is allowed when your teaching plan needs a custom sequence.'
          : null,
      curriculumRange: {
        capacity_policy: capacityPolicy,
        start_strand_id: start.strandId,
        start_substrand_id: start.subStrandId,
        end_strand_id: end.strandId,
        end_substrand_id: end.subStrandId,
        ...(contentSequence.length ? { sequence: contentSequence } : {}),
      },
    };
  }, [capacityPolicy, contentSequence, endSubStrandId, flattenedSubStrands, startSubStrandId]);

  const generationSetupFingerprint = useMemo(
    () =>
      JSON.stringify({
        selectedCurriculumId,
        selectedAcademicYearId,
        selectedSubjectId,
        selectedLevelLabel,
        selectedCohortSubjectId,
        selectedApplicationIds,
        selectedTermId: selectedTerm?.id ?? null,
        selectedTeacherId,
        title,
        lessonsPerWeek,
        lessonDurationMinutes,
        weeklyTeachingLoadConfirmed,
        contentSequence,
        startStrandId,
        startSubStrandId,
        endStrandId,
        endSubStrandId,
      }),
    [
      endStrandId,
      endSubStrandId,
      lessonDurationMinutes,
      lessonsPerWeek,
      selectedCohortSubjectId,
      selectedApplicationIds,
      selectedAcademicYearId,
      selectedCurriculumId,
      selectedLevelLabel,
      selectedSubjectId,
      selectedTeacherId,
      selectedTerm?.id,
      startStrandId,
      startSubStrandId,
      title,
      weeklyTeachingLoadConfirmed,
      contentSequence,
    ],
  );
  const previousGenerationSetupFingerprint = useRef(generationSetupFingerprint);

  useEffect(() => {
    if (previousGenerationSetupFingerprint.current === generationSetupFingerprint) {
      return;
    }

    previousGenerationSetupFingerprint.current = generationSetupFingerprint;

    if (!generationFailure) {
      return;
    }

    setGenerationFailure(null);
    clearError();
  }, [clearError, generationFailure, generationSetupFingerprint]);

  const unavailableSelectedClasses =
    !compatibleApplicationsLoading && compatibleApplicationOptions.length > 0
      ? selectedApplicationIds.filter(
          (id) =>
            !compatibleApplicationOptions.some(
              (option) => option.id === id && option.eligible !== false,
            ),
        )
      : [];
  const participationCorrection = unavailableSelectedClasses.length
    ? 'A selected class is no longer available or assigned. Review participating classes; your other draft inputs are preserved.'
    : null;
  const validateStep = useCallback(
    (step: CreateSchemeStep): CreateSchemeValidationResult => {
      return validateCreateSchemeStep({
        step,
        hasSelectedCurriculum: Boolean(selectedCurriculum),
        hasSelectedSubject: Boolean(
          resolvedSelectedSubjectId && !Number.isNaN(resolvedSelectedSubjectId),
        ),
        hasSelectedLevel: Boolean(selectedLevelLabel),
        hasSelectedCohortSubject: Boolean(resolvedSelectedCohortSubjectId && selectedContext),
        participationLoading: compatibleApplicationsLoading,
        participationError: compatibleApplicationsError ?? participationCorrection,
        hasEligibleStreams: compatibleApplicationOptions.some(
          (option) => option.eligible !== false,
        ),
        hasSelectedStreams: selectedApplicationIds.length > 0,
        hasSelectedTerm: Boolean(selectedTerm),
        hasTitle: Boolean(title.trim()),
        noActiveTermMessage: academicContext?.message,
        termCalendarIsComplete: selectedTerm?.configuration_state === 'SETUP_LOCKED',
        termCalendarSetupMessage,
        activeLearningWeekCount: availableWeekCount,
        lessonsPerWeekValue,
        weeklyTeachingLoadConfirmed,
        lessonDurationMinutesValue,
        strandsError,
        hasContentSequence: contentSequence.length > 0,
        flattenedSubStrandCount: flattenedSubStrands.length,
        rangeError: rangeValidation.error,
        hasStartStrand: Boolean(startStrandId),
        hasStartSubStrand: Boolean(startSubStrandId),
        hasEndStrand: Boolean(endStrandId),
        hasEndSubStrand: Boolean(endSubStrandId),
        hasCurriculumRange: Boolean(rangeValidation.curriculumRange),
      });
    },
    [
      academicContext?.message,
      endStrandId,
      endSubStrandId,
      flattenedSubStrands.length,
      contentSequence.length,
      availableWeekCount,
      lessonDurationMinutesValue,
      lessonsPerWeekValue,
      rangeValidation.curriculumRange,
      rangeValidation.error,
      resolvedSelectedCohortSubjectId,
      selectedContext,
      compatibleApplicationsLoading,
      compatibleApplicationsError,
      participationCorrection,
      compatibleApplicationOptions,
      selectedApplicationIds.length,
      resolvedSelectedSubjectId,
      selectedCurriculum,
      selectedLevelLabel,
      selectedTerm,
      startStrandId,
      startSubStrandId,
      strandsError,
      termCalendarSetupMessage,
      title,
      weeklyTeachingLoadConfirmed,
    ],
  );

  const handleValidationFailure = useCallback((failure: CreateSchemeValidationFailure) => {
    setStepError(failure);
    setCurrentStep(failure.step);
    setValidationFocusRequest((request) => request + 1);
  }, []);

  const validateGenerationSetup = useCallback((): CreateSchemeValidationResult => {
    for (const step of [1, 2, 3] as const) {
      const result = validateStep(step);
      if (!result.valid) {
        return result;
      }
    }

    if (!selectedTerm || !selectedOriginCohortSubjectId || !rangeValidation.curriculumRange) {
      return {
        valid: false,
        step: 4,
        target: 'generation-status',
        message: 'Complete the draft scheme setup before generating.',
      };
    }

    return { valid: true };
  }, [rangeValidation.curriculumRange, selectedOriginCohortSubjectId, selectedTerm, validateStep]);

  const loading =
    curriculaLoading ||
    academicContextLoading ||
    subjectsLoading ||
    adminContextLoading ||
    adminTeachersLoading ||
    (currentStep === 2 && termCalendarLoading) ||
    (currentStep === 3 && strandsLoading);

  const restoredPrerequisitesChecked = useRef(false);
  useEffect(() => {
    if (
      !initial ||
      restoredPrerequisitesChecked.current ||
      loading ||
      instructorAccess.isLoading ||
      planningTerms.isLoading ||
      compatibleApplicationsLoading ||
      strandsLoading ||
      termCalendarLoading
    )
      return;
    if (
      selectedContext &&
      selectedTerm &&
      eligibilityResolvedKey !== `${resolvedSelectedCohortSubjectId}:${eligibilityTermId}`
    )
      return;
    restoredPrerequisitesChecked.current = true;
    for (const step of [1, 2, 3] as const) {
      if (step >= currentStep) break;
      const result = validateStep(step);
      if (!result.valid) {
        handleValidationFailure(result);
        break;
      }
    }
  }, [
    initial,
    loading,
    instructorAccess.isLoading,
    planningTerms.isLoading,
    compatibleApplicationsLoading,
    strandsLoading,
    termCalendarLoading,
    selectedContext,
    selectedTerm,
    eligibilityResolvedKey,
    resolvedSelectedCohortSubjectId,
    eligibilityTermId,
    currentStep,
    validateStep,
    handleValidationFailure,
  ]);

  const existingApplication = compatibleApplicationOptions.find(
    (item) => item.id === resolvedSelectedCohortSubjectId && item.existing_scheme_id,
  );

  const [pacingPlan, setPacingPlan] = useState<SchemePacingPlan | null>(
    initial?.pacingPlan ?? null,
  );
  const [planFingerprint, setPlanFingerprint] = useState(initial?.planFingerprint ?? '');
  const [planAccepted, setPlanAccepted] = useState(initial?.planAccepted ?? false);
  const rangeFingerprint = JSON.stringify([
    selectedOriginCohortSubjectId,
    selectedTerm?.id,
    startStrandId,
    startSubStrandId,
    endStrandId,
    endSubStrandId,
  ]);
  const [sequenceRangeFingerprint, setSequenceRangeFingerprint] = useState(
    initial?.sequenceRangeFingerprint ?? (initial?.contentSequence?.length ? rangeFingerprint : ''),
  );
  const sequenceCurrent =
    contentSequence.length > 0 && sequenceRangeFingerprint === rangeFingerprint;
  const [planning, setPlanning] = useState(false);
  const planningInFlight = useRef(false);
  const [planningError, setPlanningError] = useState<string | null>(null);
  const planningFingerprint = JSON.stringify([
    generationSetupFingerprint,
    capacityPolicy,
    capacityQuery.data,
    selectedTerm,
    termCalendarEvents,
    strands,
    compatibleApplicationOptions,
  ]);
  const [restoredPlanChecked, setRestoredPlanChecked] = useState(!initial?.pacingPlan);
  const currentPlan =
    sequenceCurrent && restoredPlanChecked && planFingerprint === planningFingerprint ? pacingPlan : null;
  const previousPlanningFingerprint = useRef(planningFingerprint);
  useEffect(() => {
    if (previousPlanningFingerprint.current !== planningFingerprint) {
      setPlanAccepted(false);
      setPlanningError(null);
      previousPlanningFingerprint.current = planningFingerprint;
    }
  }, [planningFingerprint]);
  useEffect(() => {
    if (!planningError) return;
    const target = document.getElementById('scheme-pacing-error');
    target?.focus();
    target?.scrollIntoView?.({ block: 'nearest' });
  }, [planningError]);
  const latestPlanningFingerprint = useRef(planningFingerprint);
  latestPlanningFingerprint.current = planningFingerprint;
  const draftPacing = async (expandRange = false) => {
    if (
      planningInFlight.current ||
      !selectedTerm ||
      !selectedOriginCohortSubjectId ||
      !rangeValidation.curriculumRange
    )
      return;
    planningInFlight.current = true;
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    setPlanning(true);
    setPlanningError(null);
    if (!expandRange) setPlanAccepted(false);
    try {
      const range = { ...rangeValidation.curriculumRange };
      if (expandRange) delete range.sequence;
      const base = {
        term: selectedTerm.id,
        cohort_subject: selectedOriginCohortSubjectId,
        cohort_subject_ids: selectedApplicationIds,
        lessons_per_week: lessonsPerWeekValue ?? 1,
        lesson_duration_minutes: lessonDurationMinutesValue ?? 40,
        curriculum_range: range,
      };
      const proposed = await schemesAPI.planScheme(base);
      if (
        !isWorkspaceAuthorityCurrent(authority) ||
        latestPlanningFingerprint.current !== planningFingerprint
      )
        return;
      if (expandRange) {
        const rangeIds = new Set(proposed.sequence.map((entry) => entry.sub_strand_id));
        const retained = contentSequence.filter(
          (entry) => entry.origin !== 'RANGE' || rangeIds.has(entry.sub_strand_id),
        );
        const next = [
          ...retained,
          ...proposed.sequence.filter(
            (entry) =>
              !retained.some(
                (old) => old.origin === 'RANGE' && old.sub_strand_id === entry.sub_strand_id,
              ),
          ),
        ];
        if (
          contentSequence.length &&
          JSON.stringify(next) !== JSON.stringify(contentSequence) &&
          !window.confirm(
            `Update the range plan? Remove ${
              contentSequence
                .filter((entry) => entry.origin === 'RANGE' && !rangeIds.has(entry.sub_strand_id))
                .map(
                  (entry) =>
                    strands
                      .flatMap((strand) => strand.sub_strands)
                      .find((topic) => topic.id === entry.sub_strand_id)?.name ?? entry.entry_id,
                )
                .join(', ') || 'no topics'
            }. Append ${next.length - retained.length} new range topics. Existing additions, intentional repeats and retained topic edits stay in their order.`,
          )
        )
          return;
        setSequenceRangeFingerprint(rangeFingerprint);
        setPlanAccepted(false);
        setContentSequence(next);
        setPacingPlan(null);
        return;
      }
      if (
        !isWorkspaceAuthorityCurrent(authority) ||
        latestPlanningFingerprint.current !== planningFingerprint
      )
        return;
      setRestoredPlanChecked(true);
      setPacingPlan(proposed);
      setPlanFingerprint(planningFingerprint);
    } catch (error) {
      if (isWorkspaceAuthorityCurrent(authority))
        setPlanningError(
          resolveErrorMessage(
            error,
            expandRange ? 'Sequence could not be built. Your selections are preserved. Retry building.' : 'Pacing could not be drafted. Your inputs are preserved. Retry drafting.',
          ),
        );
    } finally {
      planningInFlight.current = false;
      if (isWorkspaceAuthorityCurrent(authority)) setPlanning(false);
    }
  };

  const [acceptedJobId, setAcceptedJobId] = useState(initial?.acceptedJobId ?? '');
  const [recoveringJob, setRecoveringJob] = useState(false);
  useEffect(() => {
    if (
      restoredPlanChecked ||
      !initial?.pacingPlan ||
      !selectedTerm ||
      !selectedOriginCohortSubjectId ||
      !rangeValidation.curriculumRange ||
      compatibleApplicationsLoading ||
      !compatibleApplicationOptions.length
    )
      return;
    if (acceptedJobId) {
      setRestoredPlanChecked(true);
      return;
    }
    let active = true;
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    void schemesAPI
      .planScheme({
        term: selectedTerm.id,
        cohort_subject: selectedOriginCohortSubjectId,
        cohort_subject_ids: selectedApplicationIds,
        lessons_per_week: lessonsPerWeekValue ?? 1,
        lesson_duration_minutes: lessonDurationMinutesValue ?? 40,
        curriculum_range: {
          ...rangeValidation.curriculumRange,
          sequence: initial.pacingPlan.sequence,
        },
      })
      .then((fresh) => {
        if (!active || !isWorkspaceAuthorityCurrent(authority)) return;
        const unchanged =
          fresh.identity === initial.pacingPlan?.identity &&
          initial.planFingerprint === planningFingerprint;
        setPacingPlan(fresh);
        setPlanFingerprint(planningFingerprint);
        setRestoredPlanChecked(true);
        setPlanAccepted(Boolean(unchanged && initial.planAccepted && sequenceCurrent));
        if (!unchanged) {
          setPlanAccepted(false);
          setCurrentStep(3);
          setPlanningError(
            'The calendar, catalogue or teaching context changed. Your inputs are preserved. Review the refreshed pacing before generating.',
          );
        }
      })
      .catch((error) => {
        if (!active || !isWorkspaceAuthorityCurrent(authority)) return;
        setRestoredPlanChecked(true);
        setPlanAccepted(false);
        setCurrentStep(3);
        setPlanningError(
          resolveErrorMessage(
            error,
            'Saved pacing could not be revalidated. Your draft is preserved. Retry planning.',
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [
    restoredPlanChecked,
    sequenceCurrent,
    initial,
    selectedTerm,
    selectedOriginCohortSubjectId,
    rangeValidation.curriculumRange,
    compatibleApplicationsLoading,
    compatibleApplicationOptions.length,
    acceptedJobId,
    activeOrg?.id,
    selectedApplicationIds,
    lessonsPerWeekValue,
    lessonDurationMinutesValue,
    planningFingerprint,
  ]);

  const updateWizardPayload = draft.updatePayload;
  const wizardSnapshot = JSON.stringify({
    currentStep,
    selectedCurriculumId,
    selectedAcademicYearId,
    selectedSubjectId,
    selectedLevelLabel,
    selectedCohortSubjectId,
    selectedApplicationIds,
    selectedTeacherId,
    title,
    titleTouched,
    lessonsPerWeek,
    lessonDurationMinutes,
    weeklyTeachingLoadConfirmed,
    startStrandId,
    startSubStrandId,
    endStrandId,
    endSubStrandId,
    rangeTouched,
    contentSequence,
    termChoice,
    capacityPolicy,
    pacingPlan,
    sequenceRangeFingerprint,
    planFingerprint,
    planAccepted,
    acceptedJobId,
  });
  useEffect(() => {
    const state = JSON.parse(wizardSnapshot) as SchemeWizardDraft;
    updateWizardPayload((current) => {
      if (JSON.stringify(current.rows.wizard?.state?.local) === wizardSnapshot) return current;
      return { ...current, rows: { wizard: { state: { base: null, local: state } } } };
    });
  }, [wizardSnapshot, updateWizardPayload]);
  const saveWizardNow = async (jobId?: string) => {
    const state = { ...JSON.parse(wizardSnapshot), ...(jobId ? { acceptedJobId: jobId } : {}) };
    draft.updatePayload(() => ({ rows: { wizard: { state: { base: null, local: state } } } }));
    await draft.persistSnapshot(draft.snapshot());
  };
  const recoverJob = async () => {
    if (!acceptedJobId || recoveringJob) return;
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    setRecoveringJob(true);
    generationControllerRef.current?.abort();
    const recoveryController = new AbortController();
    generationControllerRef.current = recoveryController;
    try {
      const job = await schemesAPI.getGenerationJob(acceptedJobId, recoveryController.signal);
      const result = await pollGenerationJob({
        initial: job,
        maxPolls: 90,
        signal: recoveryController.signal,
        getJob: (signal) => schemesAPI.getGenerationJob(acceptedJobId, signal),
        onUpdate: (item) => {
          if (isWorkspaceAuthorityCurrent(authority)) setGenerationStatus(item.label);
        },
      });
      if (!isWorkspaceAuthorityCurrent(authority)) return;
      if (result.status === 'COMPLETED' && result.result_payload.scheme) {
        draft.discard();
        await draft.persistSnapshot(draft.snapshot());
        router.push(`/schemes/${result.result_payload.scheme.id}`);
      } else
        setGenerationFailure(
          'Generation did not complete. Your draft and job reference are preserved.',
        );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      if (isWorkspaceAuthorityCurrent(authority))
        setGenerationFailure(
          resolveErrorMessage(error, 'Could not recover generation. Retry recovery.'),
        );
    } finally {
      if (isWorkspaceAuthorityCurrent(authority)) setRecoveringJob(false);
    }
  };
  const handleNext = () => {
    if (existingApplication) return;
    if (currentStep === 3 && (!sequenceCurrent || !currentPlan || !planAccepted)) {
      setPlanningError('Draft and accept pacing before continuing.');
      return;
    }
    const result = validateStep(currentStep);
    if (!result.valid) {
      handleValidationFailure(result);
      return;
    }

    setStepError(null);
    setGenerationFailure(null);
    clearError();
    setCurrentStep((step) => Math.min(step + 1, 4) as CreateSchemeStep);
  };

  const handleBack = () => {
    setStepError(null);
    setGenerationFailure(null);
    clearError();
    setCurrentStep((step) => Math.max(step - 1, 1) as CreateSchemeStep);
  };

  const handleGenerate = async () => {
    const generationAuthority = captureWorkspaceAuthority(activeOrg?.id);
    if (hasPendingOperation) {
      const recovered = await recoverPending();
      if (recovered) {
        setAcceptedJobId(recovered.job_id);
        await saveWizardNow(recovered.job_id);
      }
      return;
    }
    if (acceptedJobId) {
      void recoverJob();
      return;
    }
    if (!sequenceCurrent || !currentPlan || !planAccepted) {
      setCurrentStep(3);
      setPlanningError('Review and accept pacing before generating.');
      return;
    }
    const validationResult = validateGenerationSetup();
    if (!validationResult.valid) {
      handleValidationFailure(validationResult);
      return;
    }

    if (!selectedTerm || !selectedOriginCohortSubjectId || !rangeValidation.curriculumRange) {
      return;
    }

    try {
      setStepError(null);
      setGenerationFailure(null);
      setGenerationStatus(null);
      clearError();
      setAsyncGenerating(true);

      const payload: GenerateSchemePayload = {
        term: selectedTerm.id,
        cohort_subject: selectedOriginCohortSubjectId,
        cohort_subject_ids: selectedApplicationIds,
        title: title.trim(),
        lessons_per_week: lessonsPerWeekValue ?? 1,
        lesson_duration_minutes: lessonDurationMinutesValue ?? 40,
        curriculum_range: {
          ...rangeValidation.curriculumRange,
          sequence: currentPlan.sequence,
          accepted_plan: currentPlan.acceptance,
        },
        generation_mode: 'AI_ASSISTED_DRAFT' as const,
        ...(selectedTeacherId && !isTeachingActor && user && Number(selectedTeacherId) !== user.id
          ? { teacher: Number(selectedTeacherId) }
          : {}),
      };

      generationControllerRef.current?.abort();
      const generationController = new AbortController();
      generationControllerRef.current = generationController;
      await saveWizardNow();
      const queued = await generateScheme(payload);
      setAcceptedJobId(queued.job_id);
      await saveWizardNow(queued.job_id);
      if (!isWorkspaceAuthorityCurrent(generationAuthority)) return;
      setGenerationStatus(queued.duplicate ? 'Generation already queued.' : 'Queued.');
      const generated = await pollGenerationJob({
        initial: queued,
        maxPolls: 90,
        signal: generationController.signal,
        getJob: (signal) => schemesAPI.getGenerationJob(queued.job_id, signal),
        onUpdate: (job) =>
          setGenerationStatus(
            job.status === 'PROCESSING'
              ? 'Generating...'
              : job.status === 'QUEUED'
                ? 'Queued.'
                : job.status,
          ),
      });
      if (generated.status !== 'COMPLETED' || !generated.result_payload.scheme) {
        if (generated.error_payload.error && typeof generated.error_payload.error === 'object')
          throw { response: { data: generated.error_payload } };
        const detail =
          typeof generated.error_payload.detail === 'string'
            ? generated.error_payload.detail
            : 'Scheme generation failed. Please retry.';
        throw new Error(detail);
      }
      if (!isWorkspaceAuthorityCurrent(generationAuthority)) return;
      draft.discard();
      await draft.persistSnapshot(draft.snapshot());
      router.push(
        `/schemes/${generated.result_payload.scheme.id}?${new URLSearchParams({
          returnTo: safeReturnTo ?? '/schemes',
        }).toString()}`,
      );
    } catch (err) {
      if (!isWorkspaceAuthorityCurrent(generationAuthority)) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      const conflict = (
        err as {
          response?: {
            data?: {
              error?: { code?: string; context?: { scheme_id?: number; application_id?: number } };
            };
          };
        }
      ).response?.data?.error;
      if (conflict?.code === 'scheme_application_exists' && conflict.context?.scheme_id) {
        setCompatibleApplicationOptions((current) =>
          current.map((item) =>
            item.id === resolvedSelectedCohortSubjectId
              ? {
                  ...item,
                  eligible: false,
                  existing_scheme_id: conflict.context!.scheme_id,
                  existing_application_id: conflict.context!.application_id,
                }
              : item,
          ),
        );
        setCurrentStep(1);
        clearError();
        setGenerationFailure(null);
        return;
      }
      setGenerationFailure(resolveErrorMessage(err, 'We could not generate the draft scheme.'));
      setGenerationStatus(null);
      setGenerationFocusRequest((request) => request + 1);
    } finally {
      if (isWorkspaceAuthorityCurrent(generationAuthority)) setAsyncGenerating(false);
    }
  };

  useEffect(() => {
    if (!stepError || validationFocusRequest === 0) {
      return;
    }

    window.requestAnimationFrame(() => {
      focusValidationTarget(stepError.target);
    });
  }, [stepError, validationFocusRequest]);

  useEffect(() => {
    if (!generationFailure || generationFocusRequest === 0) {
      return;
    }

    window.requestAnimationFrame(() => {
      focusValidationTarget('generation-status');
    });
  }, [generationFailure, generationFocusRequest]);

  useEffect(() => {
    if (!stepError) {
      return;
    }

    const result = validateStep(stepError.step);
    if (result.valid) {
      setStepError(null);
    }
  }, [stepError, validateStep]);

  useEffect(() => {
    document.documentElement.style.setProperty('--assistant-widget-offset', '6rem');

    return () => {
      document.documentElement.style.removeProperty('--assistant-widget-offset');
    };
  }, []);

  const assistantContext = useMemo(
    () => ({
      pageKey: 'schemes.create',
      pageTitle: title.trim() || 'Create Draft Scheme',
      state: {
        is_loading: loading,
        assistant_default_mode: 'minimized',
        assistant_desktop_side: 'left',
        current_step: currentStep,
        term_week_count: termWeekCount,
        active_learning_weeks: availableWeekCount,
        lessons_per_week: lessonsPerWeekValue,
        total_planned_lessons: totalPlannedLessons,
        range_touched: rangeTouched,
      },
      workflowStep:
        currentStep === 1
          ? 'teaching-context'
          : currentStep === 2
            ? 'term-calendar'
            : currentStep === 3
              ? 'strand-range'
              : 'review-and-generate',
    }),
    [
      currentStep,
      title,
      availableWeekCount,
      lessonsPerWeekValue,
      loading,
      rangeTouched,
      termWeekCount,
      totalPlannedLessons,
    ],
  );

  useAssistantPageContext(assistantContext);

  if (isInstitutionalAdmin) {
    return (
      <Card className="mx-auto max-w-xl space-y-4 p-6 text-center">
        <h1 className="text-xl font-semibold theme-text">Schemes of Work Supervision</h1>
        <p className="text-sm theme-muted">
          Institutional admins supervise generated schemes by class, subject, and instructor
          progress. Draft scheme creation is reserved for assigned teachers.
        </p>
        <Link href={safeReturnTo ?? '/schemes'}>
          <Button type="button" variant="secondary">
            Back to supervision
          </Button>
        </Link>
      </Card>
    );
  }

  if (loading && currentStep === 1) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold theme-text">{title.trim() || 'Create Draft Scheme'}</h1>
        <LoadingSpinner message="Loading scheme setup..." fullScreen={false} />
      </div>
    );
  }

  if (adminContextError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold theme-text">{title.trim() || 'Create Draft Scheme'}</h1>
        <ErrorState message={adminContextError} fullScreen={false} />
      </div>
    );
  }

  const visibleError = generationFailure ? null : (stepError?.target === 'term-calendar' ? null : stepError?.message) || generateError || null;

  return (
    <div className="space-y-6 pb-24 lg:pb-12">
      <div className="flex items-center gap-3">
        <Link href={safeReturnTo ?? '/schemes'}>
          <Button type="button" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {safeReturnTo ? 'Back' : 'Back to Schemes'}
          </Button>
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold theme-text">{title.trim() || 'Create Draft Scheme'}</h1>
        <p className="mt-1 text-sm theme-subtle">
          Set the teaching context, review the term calendar, and choose the strand range before
          generating the draft.
        </p>
      </div>

      <div className="grid gap-3 xl:grid-cols-4">
        <StepMarker currentStep={currentStep} step={1} title="Teaching Context" />
        <StepMarker currentStep={currentStep} step={2} title="Calendar & Load" />
        <StepMarker currentStep={currentStep} step={3} title="Strand Range" />
        <StepMarker currentStep={currentStep} step={4} title="Review & Generate" />
      </div>

      {visibleError ? (
        <ErrorBanner
          id={STEP_ERROR_ID}
          title="Draft scheme setup"
          message={visibleError}
          onDismiss={() => {
            setStepError(null);
            setGenerationFailure(null);
            setGenerationStatus(null);
            clearError();
          }}
        />
      ) : null}

      {generationStatus ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {generationStatus} You can keep this page open while Scholaroscope prepares the scheme.
        </div>
      ) : null}

      {existingApplication ? (
        <div role="status" className="rounded-lg border theme-border p-4">
          <p>A scheme already exists for this class subject and term.</p>
          <Link
            className="underline"
            href={`/schemes/${existingApplication.existing_scheme_id}?application=${existingApplication.existing_application_id ?? ''}`}
          >
            Open existing scheme
          </Link>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="ghost"
          disabled={
            asyncGenerating || recoveringJob || hasPendingOperation || Boolean(acceptedJobId)
          }
          onClick={async () => {
            if (
              !window.confirm(
                'Discard this scheme draft and start over? Accepted generation remains available through its job.',
              )
            )
              return;
            draft.discard();
            await draft.persistSnapshot(draft.snapshot());
            window.location.reload();
          }}
        >
          Start over
        </Button>
        {hasPendingOperation ? (
          <Button
            type="button"
            disabled={submitting}
            onClick={async () => {
              try {
                const recovered = await recoverPending();
                if (recovered) {
                  setAcceptedJobId(recovered.job_id);
                  await saveWizardNow(recovered.job_id);
                }
              } catch (error) {
                setGenerationFailure(
                  resolveErrorMessage(
                    error,
                    'Could not resolve the pending generation request. Retry recovery.',
                  ),
                );
              }
            }}
          >
            Resolve pending generation request
          </Button>
        ) : null}
        {generationFailure && acceptedJobId ? (
          <Button
            type="button"
            disabled={recoveringJob}
            onClick={async () => {
              try {
                const job = await schemesAPI.getGenerationJob(acceptedJobId);
                if (job.status !== 'FAILED') {
                  await recoverJob();
                  return;
                }
                setAcceptedJobId('');
                setGenerationFailure(null);
                clearError();
              } catch (error) {
                setGenerationFailure(
                  resolveErrorMessage(error, 'Could not check generation. Retry recovery.'),
                );
              }
            }}
          >
            Review draft before retrying failed generation
          </Button>
        ) : null}
        {acceptedJobId ? (
          <Button type="button" disabled={recoveringJob} onClick={() => void recoverJob()}>
            Recover accepted generation
          </Button>
        ) : null}
        {draft.storageMessage ? <p role="alert">{draft.storageMessage}</p> : null}
      </div>
      {participationCorrection ? (
        <div role="alert">
          <p>{participationCorrection}</p>
          <Button
            type="button"
            onClick={() => {
              setSelectedApplicationIds((current) =>
                current.filter((id) => !unavailableSelectedClasses.includes(id)),
              );
              setCurrentStep(1);
            }}
          >
            Remove unavailable classes
          </Button>
        </div>
      ) : null}
      <fieldset
        disabled={hasPendingOperation || Boolean(acceptedJobId) || asyncGenerating}
        className="min-w-0 space-y-6"
      >
        {currentStep === 1 ? (
          <Card className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold theme-text">Step 1: Select teaching context</h2>
              <p className="mt-1 text-sm theme-subtle">
                Choose your assigned class and subject. Its curriculum, academic year and term are
                resolved automatically.
              </p>
            </div>

            {isTeachingActor ? (
              <Select
                label="Teaching class and subject"
                value={selectedCohortSubjectId}
                options={[
                  {
                    value: '',
                    label: instructorAccess.isLoading
                      ? 'Loading authorized teaching contexts...'
                      : contextOptions.length
                        ? 'Choose your teaching context'
                        : 'No assigned class subjects; ask your administrator to complete staffing',
                  },
                  ...contextOptions.map((option) => ({
                    value: String(option.cohortSubjectId),
                    label: schemeContextLabel(option),
                  })),
                ]}
                onChange={(event) => {
                  setSelectedCohortSubjectId(event.target.value);
                  setSelectedApplicationIds([]);
                  setTitleTouched(false);
                }}
              />
            ) : null}
            <div
              className={isTeachingActor ? 'hidden' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}
            >
              <Select
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS.curriculum}
                label="Curriculum"
                required
                aria-invalid={stepError?.target === 'curriculum' ? true : undefined}
                aria-describedby={stepError?.target === 'curriculum' ? STEP_ERROR_ID : undefined}
                value={selectedCurriculumId}
                onChange={(event) => {
                  setSelectedCurriculumId(event.target.value);
                  setSelectedAcademicYearId('');
                  setSelectedLevelLabel('');
                  setSelectedSubjectId('');
                  setSelectedCohortSubjectId('');
                  setSelectedApplicationIds([]);
                }}
                options={[
                  { value: '', label: 'Select curriculum' },
                  ...activeCurricula.map((curriculum) => ({
                    value: String(curriculum.id),
                    label: curriculum.name,
                  })),
                ]}
              />

              <Select
                label="Academic year"
                required
                value={selectedAcademicYearId}
                onChange={(event) => {
                  setSelectedAcademicYearId(event.target.value);
                  setSelectedLevelLabel('');
                  setSelectedSubjectId('');
                  setSelectedCohortSubjectId('');
                  setSelectedApplicationIds([]);
                }}
                options={[
                  { value: '', label: 'Select academic year' },
                  ...Array.from(
                    new Map(
                      curriculumFilteredContexts.map((option) => [
                        option.academicYearId,
                        {
                          value: String(option.academicYearId ?? ''),
                          label: option.academicYearName ?? 'Academic year',
                        },
                      ]),
                    ).values(),
                  ).filter((option) => option.value),
                ]}
              />

              <Select
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS.level}
                label="Level / Grade"
                required
                aria-invalid={stepError?.target === 'level' ? true : undefined}
                aria-describedby={stepError?.target === 'level' ? STEP_ERROR_ID : undefined}
                value={selectedLevelLabel}
                onChange={(event) => {
                  setSelectedLevelLabel(event.target.value);
                  setSelectedSubjectId('');
                  setSelectedCohortSubjectId('');
                  setSelectedApplicationIds([]);
                }}
                options={[
                  { value: '', label: 'Select level / grade' },
                  ...Array.from(
                    new Set(levelFilteredContexts.map((option) => option.levelLabel)),
                  ).map((levelLabel) => ({
                    value: levelLabel,
                    label: levelLabel,
                  })),
                ]}
              />

              <Select
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS.subject}
                label="Subject"
                required
                aria-invalid={stepError?.target === 'subject' ? true : undefined}
                aria-describedby={stepError?.target === 'subject' ? STEP_ERROR_ID : undefined}
                value={selectedSubjectId}
                onChange={(event) => {
                  setSelectedSubjectId(event.target.value);
                  setSelectedCohortSubjectId('');
                  setSelectedApplicationIds([]);
                }}
                options={[
                  { value: '', label: 'Select subject' },
                  ...Array.from(
                    new Map(
                      gradeFilteredContexts.map((option) => [
                        option.subjectId,
                        { value: String(option.subjectId), label: option.subjectName },
                      ]),
                    ).values(),
                  ),
                ]}
              />

              {resolvedSelectedCohortSubjectId ? (
                <div
                  id="create-scheme-streams"
                  tabIndex={-1}
                  className="rounded-lg border theme-border p-3 md:col-span-2 xl:col-span-3"
                >
                  <p className="text-sm font-medium theme-text">Eligible streams</p>
                  <p className="mt-1 text-xs theme-subtle">
                    Choose one or more server-authorized streams. Every choice is revalidated before
                    applying the scheme.
                  </p>
                  {compatibleApplicationsError ? (
                    <p className="mt-2 text-sm text-red-600">
                      {compatibleApplicationsError}{' '}
                      <Button
                        type="button"
                        onClick={() => setEligibilityRetry((value) => value + 1)}
                      >
                        Retry eligibility
                      </Button>
                    </p>
                  ) : null}
                  {compatibleApplicationsLoading ? (
                    <p className="mt-2 text-sm theme-subtle">Checking compatible classes…</p>
                  ) : null}
                  {!compatibleApplicationsLoading &&
                  !compatibleApplicationsError &&
                  compatibleApplicationOptions.length > 0 && !compatibleApplicationOptions.some((option) => option.eligible !== false) ? (
                    <p>
                      No eligible streams are available. Review the reasons below or ask your
                      administrator to review this class subject.
                    </p>
                  ) : null}
                  {!compatibleApplicationsLoading &&
                  !compatibleApplicationsError &&
                  compatibleApplicationOptions.length === 0 ? (
                    <p>No matching streams were found for this class subject and term.</p>
                  ) : null}
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {compatibleApplicationOptions.map((option) => {
                      const checked = selectedApplicationIds.includes(option.id);
                      return (
                        <label
                          key={option.id}
                          className="flex items-center gap-2 text-sm theme-text"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={compatibleApplicationsLoading || option.eligible === false}
                            onChange={(event) =>
                              setSelectedApplicationIds((current) =>
                                event.target.checked
                                  ? [...current, option.id]
                                  : current.filter((id) => id !== option.id),
                              )
                            }
                          />
                          <span>
                            {option.subject_name} · {option.operational_grade} ·{' '}
                            {option.academic_year_name} · {option.cohort_name}
                            {option.reason ? (
                              <span className="block text-xs theme-subtle">{option.reason}</span>
                            ) : null}
                            {option.action_key && option.action_key !== 'OPEN_SCHEME' ? (
                              <span className="block text-xs">
                                {option.action_key === 'REVIEW_STAFFING' ? (
                                  capabilities.can_manage_staff ? (
                                    <Link className="underline" href="/admin/instructors">
                                      Review teacher assignments
                                    </Link>
                                  ) : (
                                    'Ask your administrator to assign the scheme teacher to this stream.'
                                  )
                                ) : null}
                                {option.action_key === 'REGISTER_SUBJECT' ? (
                                  capabilities.can_manage_subjects ? (
                                    <Link
                                      className="underline"
                                      href={`/academic/subjects/${option.subject_id}`}
                                    >
                                      Review subject registration
                                    </Link>
                                  ) : (
                                    'Ask your administrator to complete subject and content registration.'
                                  )
                                ) : null}
                                {option.action_key === 'REVIEW_YEAR' ? (
                                  capabilities.can_manage_academic_setup ? (
                                    <Link className="underline" href="/academic/years">
                                      Review year setup progress
                                    </Link>
                                  ) : (
                                    'Your administrator needs to finish academic-year setup before this stream is ready.'
                                  )
                                ) : null}
                                {option.action_key === 'REVIEW_CONTEXT'
                                  ? 'Choose a stream with the same curriculum, subject, grade and operational year.'
                                  : null}
                              </span>
                            ) : null}
                            {option.existing_scheme_id ? (
                              <Link
                                className="block text-xs underline"
                                href={`/schemes/${option.existing_scheme_id}`}
                              >
                                Open existing scheme
                              </Link>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS['term-status']}
                tabIndex={-1}
                aria-describedby={stepError?.target === 'term-status' ? STEP_ERROR_ID : undefined}
                className="rounded-lg border theme-border theme-surface-elevated px-3 py-2 outline-none"
              >
                <p className="text-xs font-medium theme-subtle">Current teaching term</p>
                {planningTerms.data && planningTerms.data.length > 1 ? (
                  <Select
                    label="Planning term (required)"
                    value={selectedTerm ? String(selectedTerm.id) : ''}
                    options={[
                      { value: '', label: 'Choose a planning term' },
                      ...planningTerms.data.map((term) => ({
                        value: term.id,
                        label: `${term.name} - ${formatDateRange(term.start_date, term.end_date)}`,
                      })),
                    ]}
                    onChange={(event) => {
                      setTermChoice({
                        context: resolvedSelectedCohortSubjectId,
                        value: event.target.value,
                      });
                      setSelectedApplicationIds([]);
                    }}
                  />
                ) : null}
                {planningTerms.isError ? (
                  <p role="alert">Planning terms could not be loaded. Refresh the page to retry.</p>
                ) : null}
                {academicContextLoading ? (
                  <p className="mt-1 text-sm theme-muted">Resolving from selected class subject…</p>
                ) : selectedTerm ? (
                  <div className="mt-1 space-y-1">
                    <p className="text-sm font-semibold theme-text">{selectedTerm.name}</p>
                    <p className="text-xs theme-muted">
                      {formatDateRange(selectedTerm.start_date, selectedTerm.end_date)}
                      {' • '}
                      {termWeekCount} weeks
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-amber-700">
                    {academicContextError instanceof Error
                      ? academicContextError.message
                      : (academicContext?.message ??
                        'Choose a class subject to resolve the current term.')}
                  </p>
                )}
              </div>

              {!isTeachingActor ? (
                <Select
                  id="create-scheme-teacher"
                  label="Teacher"
                  value={selectedTeacherId}
                  onChange={(event) => setSelectedTeacherId(event.target.value)}
                  options={[{ value: '', label: 'Select teacher' }, ...teacherOptions]}
                />
              ) : null}
            </div>

            <Input
              id={CREATE_SCHEME_TARGET_ELEMENT_IDS.title}
              label="Scheme title"
              required
              aria-invalid={stepError?.target === 'title' ? true : undefined}
              aria-describedby={stepError?.target === 'title' ? STEP_ERROR_ID : undefined}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleTouched(true);
              }}
              placeholder="Grade 7 Mathematics Term 1 Scheme of Work"
            />

            {selectedTerm ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <div className="flex items-start gap-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-medium">Teaching term</p>
                    <p className="mt-1">
                      {selectedTerm.name} runs from{' '}
                      {formatDateRange(selectedTerm.start_date, selectedTerm.end_date)}. The draft
                      will use {termWeekCount} term weeks from the server term dates.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </Card>
        ) : null}

        {currentStep === 2 ? (
          <Card className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold theme-text">
                Step 2: Review term calendar and teaching load
              </h2>
              <p className="mt-1 text-sm theme-subtle">
                {selfManagedTeachingAdmin
                  ? 'Your workspace term calendar defines breaks, exams, and holidays for every scheme in this term. Set only the subject-specific teaching load here.'
                  : 'The organization term calendar defines breaks, exams, and holidays for every scheme in this term. Set only the subject-specific teaching load here.'}
              </p>
            </div>

            {selectedTerm ? (
              <>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                  <div className="rounded-lg bg-gray-50 px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Total term weeks
                    </p>
                    <p className="mt-1 text-base font-semibold theme-text">{termWeekCount}</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Active learning weeks
                    </p>
                    <p className="mt-1 text-base font-semibold theme-text">
                      {capacityQuery.data?.weeks.filter((week) => week.available > 0).length ??
                        'Review capacity'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-gray-50 px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Lessons per week
                    </p>
                    <p className="mt-1 text-base font-semibold theme-text">
                      {lessonsPerWeekValue ?? 'Not set'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-gray-50 px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Available lesson capacity
                    </p>
                    <p className="mt-1 text-base font-semibold theme-text">{totalPlannedLessons}</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      Calendar weeks
                    </p>
                    <p className="mt-1 text-base font-semibold theme-text">
                      {exceptionalWeeks.length}
                    </p>
                  </div>
                </div>

                {capacityQuery.data ? (
                  <>
                    <SchemeCapacitySummary capacity={capacityQuery.data} />
                    <details>
                      <summary>Adjust estimated capacity</summary>
                      <p className="text-sm theme-subtle">
                        Teaching weekdays assumption (Monday is 0, Sunday is 6)
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
                          <label key={day}>
                            <input
                              type="checkbox"
                              checked={(
                                capacityPolicy.teaching_weekdays ?? [0, 1, 2, 3, 4]
                              ).includes(index)}
                              onChange={(event) => {
                                const previous = capacityPolicy.teaching_weekdays ?? [
                                  0, 1, 2, 3, 4,
                                ];
                                const next = event.target.checked
                                  ? [...previous, index]
                                  : previous.filter((value) => value !== index);
                                if (next.length) setCapacityPolicy({ teaching_weekdays: next });
                              }}
                            />{' '}
                            {day}
                          </label>
                        ))}
                      </div>
                      {capacityQuery.data.weeks
                        .filter((week) => week.method === 'ESTIMATED')
                        .map((week) => (
                          <label key={week.week_number} className="block">
                            Week {week.week_number} available lessons
                            <input
                              type="number"
                              min={0}
                              max={week.baseline}
                              value={
                                capacityPolicy.weekly_overrides?.[String(week.week_number)] ??
                                week.available
                              }
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (Number.isInteger(value) && value >= 0 && value <= week.baseline)
                                  setCapacityPolicy((previous) => ({
                                    ...previous,
                                    weekly_overrides: {
                                      ...previous.weekly_overrides,
                                      [String(week.week_number)]: value,
                                    },
                                  }));
                              }}
                            />
                          </label>
                        ))}
                    </details>
                  </>
                ) : (
                  <p role="status">
                    {capacityQuery.isError
                      ? 'Capacity could not be loaded. Retry before reviewing pacing.'
                      : 'Loading teaching capacity?'}
                  </p>
                )}

                {termCalendarState ? (
                  <div
                    id={CREATE_SCHEME_TARGET_ELEMENT_IDS['term-calendar']}
                    tabIndex={-1}
                    role={stepError?.target === 'term-calendar' ? 'alert' : 'status'}
                    aria-label={termCalendarState.title}
                    className={`rounded-xl border px-4 py-4 text-sm outline-none ${
                      termCalendarState.state === 'READY'
                        ? 'border-green-200 bg-green-50 text-green-900'
                        : termCalendarState.state === 'HISTORICAL'
                          ? 'theme-border bg-gray-50 theme-text'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        {termCalendarState.state === 'READY' ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                          <Info className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        <div>
                          <p className="font-medium">
                            {termCalendarState.state === 'READY' ? (
                              <>
                                <span aria-hidden="true">✓ </span>
                                {termCalendarState.title}
                              </>
                            ) : (
                              termCalendarState.title
                            )}
                          </p>
                          <p className="mt-1">{termCalendarState.message}</p>
                        </div>
                      </div>
                      {termCalendarState.showConfigurationAction && selectedTerm ? (
                        <Link
                          href={termCalendarSetupHref}
                          onClick={async (event) => {
                            event.preventDefault();
                            const authority = captureWorkspaceAuthority(activeOrg?.id);
                            try {
                              await saveWizardNow();
                              if (isWorkspaceAuthorityCurrent(authority))
                                router.push(termCalendarSetupHref);
                            } catch {
                              setGenerationFailure(
                                'The draft could not be saved. Retry before opening term setup.',
                              );
                            }
                          }}
                        >
                          <Button type="button" variant="secondary" size="sm">
                            {termCalendarState.state === 'READY' ? termCalendarState.actionLabel : 'Complete term calendar'}
                          </Button>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {termCalendarError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900">
                    {termCalendarError}
                  </div>
                ) : null}

                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm text-blue-900">
                  <div className="flex items-start gap-3">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">Weekly teaching periods</p>
                      <p className="mt-1">
                        Different subjects meet different numbers of times per week. Mathematics may
                        meet 5 times, while Computer Studies may meet 3 times. This controls how
                        many lesson rows are created in each active week.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="space-y-2">
                    <Input
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['lessons-per-week']}
                      label="Weekly teaching periods / lessons per week"
                      required
                      aria-invalid={stepError?.target === 'lessons-per-week' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'lessons-per-week' ? STEP_ERROR_ID : undefined
                      }
                      type="number"
                      min={1}
                      max={10}
                      step={1}
                      value={lessonsPerWeek}
                      onChange={(event) => {
                        setLessonsPerWeek(event.target.value);
                        setWeeklyTeachingLoadConfirmed(false);
                      }}
                    />
                    <p className="text-sm theme-subtle">
                      Set this deliberately even if the subject meets once per week.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Input
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['lesson-duration']}
                      label="Lesson duration in minutes"
                      required
                      aria-invalid={stepError?.target === 'lesson-duration' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'lesson-duration' ? STEP_ERROR_ID : undefined
                      }
                      type="number"
                      min={20}
                      max={120}
                      step={5}
                      value={lessonDurationMinutes}
                      onChange={(event) => setLessonDurationMinutes(event.target.value)}
                    />
                    <p className="text-sm theme-subtle">
                      This snapshot is stored with the generated scheme for future reference.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-3 rounded-xl border theme-border bg-gray-50 px-4 py-3 text-sm theme-text">
                  <input
                    id={CREATE_SCHEME_TARGET_ELEMENT_IDS['weekly-load-confirmation']}
                    type="checkbox"
                    required
                    aria-invalid={
                      stepError?.target === 'weekly-load-confirmation' ? true : undefined
                    }
                    aria-describedby={
                      stepError?.target === 'weekly-load-confirmation' ? STEP_ERROR_ID : undefined
                    }
                    className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    checked={weeklyTeachingLoadConfirmed}
                    onChange={(event) => setWeeklyTeachingLoadConfirmed(event.target.checked)}
                  />
                  <span>
                    I confirm this subject should generate {lessonsPerWeekValue ?? lessonsPerWeek}{' '}
                    lesson row{lessonsPerWeekValue === 1 ? '' : 's'} in each active week.
                  </span>
                </label>

                <div className="space-y-3">
                  {derivedWeeks.map((week) => {
                    const exceptional = week.week_type !== 'TEACHING';

                    return (
                      <div
                        key={week.week_number}
                        className="rounded-xl border theme-border px-4 py-4"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold theme-text">
                                Week {week.week_number}
                              </p>
                              {exceptional ? (
                                <Badge variant="default" size="sm">
                                  {getSchemeWeekTypeLabel(week.week_type)}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="text-sm theme-text">{exceptional ? week.label : ''}</p>
                            <p className="text-sm theme-subtle">{week.notes.trim()}</p>
                          </div>
                          <div className="text-xs theme-subtle">
                            {exceptional ? 'Term calendar' : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}
          </Card>
        ) : null}

        {currentStep === 3 ? (
          <Card className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold theme-text">Step 3: Select curriculum range</h2>
              <p className="mt-1 text-sm theme-subtle">
                Choose the topics this scheme should cover. You can start from any strand or
                sub-strand and end at any topic that fits your teaching plan.
              </p>
            </div>

            {strandsError ? (
              <div
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS['strand-range-status']}
                tabIndex={-1}
                aria-describedby={
                  stepError?.target === 'strand-range-status' ? STEP_ERROR_ID : undefined
                }
                className="outline-none"
              >
                <ErrorState message={strandsError} fullScreen={false} />
              </div>
            ) : strands.length === 0 ? (
              <div
                id={CREATE_SCHEME_TARGET_ELEMENT_IDS['strand-range-status']}
                tabIndex={-1}
                aria-describedby={
                  stepError?.target === 'strand-range-status' ? STEP_ERROR_ID : undefined
                }
                className="rounded-xl border theme-border bg-gray-50 px-4 py-5 text-sm theme-subtle outline-none"
              >
                {NO_REGISTERED_STRAND_RANGE_MESSAGE}
              </div>
            ) : (
              <div className="space-y-4">
                {rangeValidation.warning ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    {rangeValidation.warning}
                  </div>
                ) : null}

                <div className="grid gap-4 xl:grid-cols-2">
                  <Card className="space-y-4">
                    <h3 className="text-base font-semibold theme-text">First topic to cover</h3>
                    <Select
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['start-strand']}
                      label="First Strand"
                      required
                      aria-invalid={stepError?.target === 'start-strand' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'start-strand' ? STEP_ERROR_ID : undefined
                      }
                      value={startStrandId}
                      onChange={(event) => {
                        const nextStrandId = event.target.value;
                        setRangeTouched(true);
                        setStartStrandId(nextStrandId);
                        setStartSubStrandId(resolveSubStrandIdForStrand(nextStrandId, 'first'));
                      }}
                      options={[{ value: '', label: 'Select first strand' }, ...startStrandOptions]}
                    />
                    <Select
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['start-substrand']}
                      label="First Sub-strand"
                      required
                      aria-invalid={stepError?.target === 'start-substrand' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'start-substrand' ? STEP_ERROR_ID : undefined
                      }
                      value={startSubStrandId}
                      onChange={(event) => {
                        setRangeTouched(true);
                        setStartSubStrandId(event.target.value);
                      }}
                      options={[
                        { value: '', label: 'Select first sub-strand' },
                        ...startSubStrandOptions,
                      ]}
                    />
                  </Card>

                  <Card className="space-y-4">
                    <h3 className="text-base font-semibold theme-text">Last topic to cover</h3>
                    <Select
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['end-strand']}
                      label="Last Strand"
                      required
                      aria-invalid={stepError?.target === 'end-strand' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'end-strand' ? STEP_ERROR_ID : undefined
                      }
                      value={endStrandId}
                      onChange={(event) => {
                        const nextStrandId = event.target.value;
                        setRangeTouched(true);
                        setEndStrandId(nextStrandId);
                        setEndSubStrandId(resolveSubStrandIdForStrand(nextStrandId, 'last'));
                      }}
                      options={[{ value: '', label: 'Select last strand' }, ...endStrandOptions]}
                    />
                    <Select
                      id={CREATE_SCHEME_TARGET_ELEMENT_IDS['end-substrand']}
                      label="Last Sub-strand"
                      required
                      aria-invalid={stepError?.target === 'end-substrand' ? true : undefined}
                      aria-describedby={
                        stepError?.target === 'end-substrand' ? STEP_ERROR_ID : undefined
                      }
                      value={endSubStrandId}
                      onChange={(event) => {
                        setRangeTouched(true);
                        setEndSubStrandId(event.target.value);
                      }}
                      options={[
                        { value: '', label: 'Select last sub-strand' },
                        ...endSubStrandOptions,
                      ]}
                    />
                  </Card>
                </div>
              </div>
            )}
            <div className="space-y-4">
              {contentSequence.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={planning || !rangeValidation.curriculumRange}
                  onClick={() => void draftPacing(true)}
                >
                  Reconcile changed range
                </Button>
              ) : null}
              {contentSequence.length ? (
                <>
                  <CarryForwardSuggestions
                    streamIds={selectedApplicationIds}
                    onAccept={(entry) =>
                      setContentSequence((current) =>
                        current.some(
                          (item) =>
                            item.sub_strand_id === entry.sub_strand_id &&
                            item.source_entry_id === entry.source_entry_id &&
                            JSON.stringify(item.stream_ids ?? []) ===
                              JSON.stringify(entry.stream_ids ?? []),
                        )
                          ? current
                          : [...current, entry],
                      )
                    }
                  />
                  <ContentSequenceEditor
                    assistedPacing
                    strands={strands}
                    value={contentSequence}
                    streams={compatibleApplicationOptions
                      .filter((option) => selectedApplicationIds.includes(option.id))
                      .map((option) => ({ id: option.id, label: option.cohort_name }))}
                    capacity={
                      selectedTerm?.configuration_state === 'SETUP_LOCKED' && lessonsPerWeekValue
                        ? (capacityQuery.data?.capacity ?? null)
                        : null
                    }
                    onChange={setContentSequence}
                  />
                </>
              ) : null}
              {planningError ? (
                <div
                  id="scheme-pacing-error"
                  tabIndex={-1}
                  role="alert"
                  className="flex gap-2 rounded border theme-border p-4 theme-text"
                >
                  <Info aria-hidden="true" className="h-5 w-5 shrink-0" />
                  <p>{planningError}</p>
                </div>
              ) : null}
              {currentPlan ? (
                <>
                  <SchemePacingReview plan={currentPlan} />
                  <div
                    role="note"
                    className="flex gap-2 rounded border theme-border p-4 theme-text"
                  >
                    <Info aria-hidden="true" className="h-5 w-5 shrink-0" />
                    <p>
                      Pacing is a suggestion based on canonical outcomes, not an official curriculum
                      time requirement. Review practical work and local teaching needs.
                    </p>
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={planAccepted}
                      aria-describedby={planningError ? 'scheme-pacing-guidance scheme-pacing-error' : 'scheme-pacing-guidance'}
                      aria-invalid={planningError ? true : undefined}
                      onChange={(event) => {
                        setPlanAccepted(event.target.checked);
                        setPlanningError(null);
                      }}
                    />{' '}
                    Accept this pacing, suggested carry-forward and assumptions
                  </label>
                </>
              ) : null}
            </div>
          </Card>
        ) : null}

        {generationFailure ? (
          <Card
            id={CREATE_SCHEME_TARGET_ELEMENT_IDS['generation-status']}
            role="alert"
            aria-live="polite"
            tabIndex={-1}
            className="space-y-6 outline-none"
          >
            <div>
              <h2 className="text-lg font-semibold theme-text">Draft scheme generation failed</h2>
              <p className="mt-1 text-sm theme-subtle">{generationFailure}</p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={submitting || asyncGenerating}
              >
                {submitting || asyncGenerating
                  ? (generationStatus ?? 'Retrying...')
                  : 'Retry generation'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setGenerationFailure(null);
                  clearError();
                  setCurrentStep(3);
                }}
              >
                Back to strand range
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setGenerationFailure(null);
                  clearError();
                  setCurrentStep(2);
                }}
              >
                Back to teaching load
              </Button>
              <Link href="/schemes">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setGenerationFailure(null);
                    clearError();
                  }}
                >
                  Back to schemes
                </Button>
              </Link>
            </div>
          </Card>
        ) : currentStep === 4 ? (
          <Card className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold theme-text">Step 4: Review and generate</h2>
              <p className="mt-1 text-sm theme-subtle">
                Confirm the draft scheme setup before generating the editable table.
              </p>
            </div>

            <dl className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Curriculum
                </dt>
                <dd className="mt-1 text-sm theme-text">
                  {selectedCurriculum?.name ?? 'Not selected'}
                </dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Subject
                </dt>
                <dd className="mt-1 text-sm theme-text">{selectedSubjectLabel}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Level / Grade
                </dt>
                <dd className="mt-1 text-sm theme-text">{selectedLevelLabel || 'Not selected'}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Teaching Term
                </dt>
                <dd className="mt-1 text-sm theme-text">{selectedTerm?.name ?? 'Not selected'}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Total term weeks
                </dt>
                <dd className="mt-1 text-sm theme-text">{termWeekCount}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Active weeks
                </dt>
                <dd className="mt-1 text-sm theme-text">
                  {capacityQuery.data?.weeks.filter((week) => week.available > 0).length ??
                    'Review capacity'}
                </dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Lessons per week
                </dt>
                <dd className="mt-1 text-sm theme-text">{lessonsPerWeekValue ?? 'Not set'}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Lesson duration
                </dt>
                <dd className="mt-1 text-sm theme-text">
                  {lessonDurationMinutesValue ?? 'Not set'} minutes
                </dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Available lesson capacity
                </dt>
                <dd className="mt-1 text-sm theme-text">{totalPlannedLessons}</dd>
              </div>
              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Calendar event weeks
                </dt>
                <dd className="mt-1 text-sm theme-text">
                  {exceptionalWeeks.length === 0
                    ? 'None'
                    : exceptionalWeeks
                        .map(
                          (week) =>
                            `Week ${week.week_number} (${getSchemeWeekTypeLabel(week.week_type)})`,
                        )
                        .join(', ')}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border theme-border bg-gray-50 px-4 py-4">
              <p className="text-sm font-medium theme-text">Original range</p>
              <p className="mt-1 text-sm theme-subtle">
                {
                  flattenedSubStrands.find((item) => String(item.subStrandId) === startSubStrandId)
                    ?.strandName
                }
                {' • '}
                {
                  flattenedSubStrands.find((item) => String(item.subStrandId) === startSubStrandId)
                    ?.subStrandName
                }
                {'  '}to{'  '}
                {
                  flattenedSubStrands.find((item) => String(item.subStrandId) === endSubStrandId)
                    ?.strandName
                }
                {' • '}
                {
                  flattenedSubStrands.find((item) => String(item.subStrandId) === endSubStrandId)
                    ?.subStrandName
                }
              </p>
              {rangeValidation.warning ? (
                <p className="mt-3 text-sm text-amber-700">{rangeValidation.warning}</p>
              ) : null}
            </div>

            {currentPlan && planAccepted ? (
              <SchemePacingReview plan={currentPlan} />
            ) : (
              <p role="alert">Planning inputs changed. Return to Step 3 and review pacing.</p>
            )}
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm text-blue-900">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Reflection notice</p>
                  <p className="mt-1">{REFLECTION_NOTICE}</p>
                </div>
              </div>
            </div>
          </Card>
        ) : null}
      </fieldset>
      <div className="sticky bottom-20 z-20 flex flex-col gap-3 rounded-lg border theme-border theme-card p-3 sm:bottom-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={handleBack}
          disabled={(currentStep === 1 && !generationFailure) || submitting}
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>

        <div className="flex flex-col gap-3 sm:flex-row">
          {currentStep === 3 ? (
            <p id="scheme-pacing-guidance" role="status" className="text-sm theme-text">
              {!rangeValidation.curriculumRange
                ? 'Select a valid first and last topic.'
                : !sequenceCurrent
                  ? 'Build a sequence before drafting pacing.'
                  : !currentPlan
                    ? 'Draft pacing for the current sequence.'
                    : !planAccepted
                      ? 'Review pacing and check the acceptance box to continue.'
                      : 'Pacing accepted.'}
            </p>
          ) : null}
          {generationFailure ? null : currentStep < 4 ? (
            <Button
              type="button"
              onClick={() => {
                if (currentStep === 3 && !sequenceCurrent) {
                  void draftPacing(true);
                  return;
                }
                if (currentStep === 3 && !currentPlan) {
                  void draftPacing();
                  return;
                }
                handleNext();
              }}
              disabled={
                Boolean(existingApplication) ||
                (currentStep === 1 && compatibleApplicationsLoading) ||
                (currentStep === 3 &&
                  (planning ||
                    !rangeValidation.curriculumRange ||
                    (sequenceCurrent && Boolean(currentPlan) && !planAccepted)))
              }
            >
              {currentStep !== 3
                ? 'Next'
                : !sequenceCurrent
                  ? planning
                    ? 'Building sequence…'
                    : 'Build sequence from range'
                  : !currentPlan
                    ? planning
                      ? 'Drafting pacing…'
                      : 'Draft pacing'
                    : 'Next'}
              {currentStep !== 3 || currentPlan ? <ChevronRight className="h-4 w-4" /> : null}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={submitting || asyncGenerating}
            >
              {submitting || asyncGenerating
                ? (generationStatus ?? 'Queueing...')
                : 'Generate Draft Scheme'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
