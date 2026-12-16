'use client';
import { entrySelectionIsValid, initialEntrySelection } from '@/app/core/lib/lessonPreparationScope';

import { extractFieldErrors } from '@/app/core/errors/fieldErrors';
import { useAuth } from '@/app/context/AuthContext';
import { useSchemePreparation, useCreateSchemePreparation, usePreparationEntries, usePreparationTerms } from '@/app/core/hooks/useSchemePreparation';
import { useLessonPreparationDraft, type PreparationDraft } from '@/app/core/hooks/useLessonPreparationDraft';
import { teachingContextLabel } from '@/app/core/lib/academicScope';
import type { FormEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { parseAppDestination } from '@/app/core/auth/navigation';
import {
    ArrowLeft,
    Bot,
    BookOpen,
    CalendarClock,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Info,
} from 'lucide-react';
import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { CurriculumLifecycleAccessState } from '@/app/core/components/curriculum/CurriculumLifecycleAccessState';
import { CurriculumLifecycleNotice } from '@/app/core/components/curriculum/CurriculumLifecycleNotice';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { ErrorState } from '@/app/components/ui/ErrorState';
import { FormValidationSummary } from '@/app/components/ui/forms';
import { Input } from '@/app/components/ui/Input';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import {
    getFormFieldErrorMessage,
    hasFormFieldErrors,
    useFormValidationFeedback,
    type FormFieldErrors,
} from '@/app/core/forms';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import {
    validateReferencePages,
} from '@/app/core/lib/lessonPlanReferences';
import { getLessonGenerationSource } from '@/app/core/lib/lessonPlanGeneration';
import { emitLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { pollGenerationJob } from '@/app/core/lib/pollGenerationJob';
import { LessonPlanOutcomeProviderSlot } from '@/app/core/components/lessonPlans/LessonPlanOutcomeProviderSlot';
import {
    LESSON_PLAN_FIELD_LABELS,
    LESSON_PLAN_GENERATION_FIELD_ORDER,
    validateLessonPlanGenerationForm,
    type LessonPlanGenerationField,
} from '@/app/core/components/lessonPlans/lessonPlanFormValidation';
import { useAcademicLifecycleContext, useCurricula } from '@/app/core/hooks/useAcademic';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { useScrollIntoViewOnMessage } from '@/app/core/hooks/useScrollIntoViewOnMessage';
import { canCreateCurriculumWork, resolveCurriculumForType } from '@/app/core/lib/curriculumLifecycle';
import {
    useCreateLessonPlan,
    useGenerateLessonPlan,
    useLessonGapSuggestions,
    useLessonFollowUpSelections,
    useLessonPlanCurriculumContext,
} from '@/app/core/hooks/useLessonPlans';
import type { ApiError } from '@/app/core/types/errors';
import { resolveErrorMessage } from '@/app/core/types/errors';
import type {
    LessonPlan,
    LessonPlanCreatePayload,
    LessonPlanUpdatePayload,
    PlannedOutcome,
    ReferencePageInput,
} from '@/app/core/types/lessonPlans';

export function GenerateLessonPlanPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const entryId = Number(searchParams.get('scheme_entry')) || null;
    const applicationId = Number(searchParams.get('scheme_application')) || null;
    const entryContext = useSchemePreparation(entryId, applicationId);
    const [preparationWeek, setPreparationWeek] = useState<number | null>(null);
    const [reconciliationEntry, setReconciliationEntry] = useState<number | null>(null);
    const [reconciliationChoices, setReconciliationChoices] = useState<Array<{ id: number; label: string }>>([]);
    const { curricula } = useCurricula();
    const {
        assignments,
        isSelfManagedTeachingAdmin,
        isLoading: assignmentsLoading,
        error: assignmentsError,
    } = useInstructorCohortAccess({ scope: 'current' });
    const {
        createLessonPlan,
        submitting: creatingLessonPlan,
        error: createError,
        clearError: clearCreateError,
    } = useCreateLessonPlan();
    const {
        generateLessonPlan,
        submitting: generatingLessonPlan,
        error: generateError,
        clearError: clearGenerateError,
    } = useGenerateLessonPlan();

    const [cohortSubjectId, setCohortSubjectId] = useState('');
    const [requestedTermId, setRequestedTermId] = useState<number | null>(null);
    const [title, setTitle] = useState('');
    const [theme, setTheme] = useState('');
    const [plannedOutcomes, setPlannedOutcomes] = useState<PlannedOutcome[]>([]);
    const [referencePages, setReferencePages] = useState<ReferencePageInput[]>([]);
    const followUpSelection = useLessonFollowUpSelections();
    const [selectedFollowUpIds, setSelectedFollowUpIds] = useState<number[]>([]);
    const [fieldErrors, setFieldErrors] = useState<FormFieldErrors<LessonPlanGenerationField>>({});
    const [useAi, setUseAi] = useState(true);
    const [submittingError, setSubmittingError] = useState<string | null>(null);
    const [generationStatus, setGenerationStatus] = useState<string | null>(null);
    const [asyncGenerating, setAsyncGenerating] = useState(false);
    const [guidanceOpen, setGuidanceOpen] = useState(false);
    const generationControllerRef = useRef<AbortController | null>(null);

    useEffect(() => () => generationControllerRef.current?.abort(), []);
    const [draftLessonPlan, setDraftLessonPlan] = useState<{
        id: number;
        cohortSubjectId: number;
        termId: number;
        contentRevision: number;
    } | null>(null);
    const requestedCohortSubjectId = entryId ? (entryContext.data ? String(entryContext.data.cohort_subject) : null) : searchParams.get('cohort_subject');
    const safeReturnTo = useMemo(() => {
        const value = searchParams.get('returnTo');
        return parseAppDestination(value);
    }, [searchParams]);

    const selectedCohortSubjectId = cohortSubjectId ? Number(cohortSubjectId) : null;
    const {
        data: academicContext,
        isLoading: academicContextLoading,
        error: academicContextError,
    } = useAcademicLifecycleContext({
        cohortSubjectId: selectedCohortSubjectId,
        enabled: Boolean(selectedCohortSubjectId),
    });
    const selectedContextTerm = academicContext?.term ?? academicContext?.active_term ?? academicContext?.current_term ?? null;
    const planningTerms = usePreparationTerms(selectedCohortSubjectId);
    const selectedTermId = entryId ? entryContext.data?.term ?? null : requestedTermId ?? selectedContextTerm?.id ?? null;
    const {
        curriculumContext,
        loading: curriculumLoading,
        error: curriculumError,
        refetch: refetchCurriculumContext,
    } = useLessonPlanCurriculumContext(selectedCohortSubjectId, selectedTermId);

    const { workspaceGeneration, user, activeOrg } = useAuth();
    const preparationIdentity = `${user?.id}:${activeOrg?.id}:${workspaceGeneration}:${entryId}:${applicationId}:${selectedCohortSubjectId}:${selectedTermId}`;
    const currentPreparation = useRef(preparationIdentity);
    currentPreparation.current = preparationIdentity;
    useEffect(() => {
        setDraftLessonPlan(null);
        setAsyncGenerating(false);
        setSubmittingError(null);
        setGenerationStatus(null);
        return () => generationControllerRef.current?.abort();
    }, [preparationIdentity]);
    const restorePreparation = useCallback((draft: PreparationDraft) => {
        setTitle(draft.title);
        setTheme(draft.theme);
        setReferencePages(draft.references);
        setPlannedOutcomes(draft.outcomes);
    }, []);
    const preparationDraft = useLessonPreparationDraft(selectedCohortSubjectId, selectedTermId, restorePreparation,
        entryId ? `${entryId}:${applicationId}` : '');
    const [scopeNotice, setScopeNotice] = useState(false);
    const entryOutcomes = entryContext.data?.planned_outcomes;
    const flexibleEntry = Boolean(entryContext.data?.curriculum_metadata?.flexible);
    const scopeValid = !entryId || (flexibleEntry ? plannedOutcomes.length > 0 : entrySelectionIsValid(plannedOutcomes, entryOutcomes ?? []));
    const incompatibleReferences = Boolean(entryId && referencePages.some((ref) => (ref.outcome_id && !plannedOutcomes.some((item) => item.outcome_id === ref.outcome_id)) || (ref.strand_id && ref.strand_id !== plannedOutcomes[0]?.strand_id) || (ref.sub_strand_id && ref.sub_strand_id !== plannedOutcomes[0]?.sub_strand_id)));
    const savePreparationDraft = useRef(preparationDraft.save);
    savePreparationDraft.current = preparationDraft.save;
    useEffect(() => {
        if (!preparationDraft.ready || !scopeValid || !entryContext.data || !entryId || !selectedCohortSubjectId || !selectedTermId || preparationDraft.storageState === 'loading') return;
        const timer = setTimeout(() => {
            void savePreparationDraft.current({ title, theme, references: referencePages, outcomes: plannedOutcomes })
                .catch(() => { if (currentPreparation.current === preparationIdentity) setSubmittingError('Your preparation draft could not be saved on this device. Keep this page open and retry.'); });
        }, 500);
        return () => clearTimeout(timer);
    }, [preparationDraft.ready, scopeValid, entryContext.data, entryId, selectedCohortSubjectId, selectedTermId, preparationDraft.storageState, title, theme, referencePages, plannedOutcomes, preparationIdentity]);
    const leaveForScheme = async (href: string) => {
        try {
            await preparationDraft.save({ title, theme, references: referencePages, outcomes: plannedOutcomes });
            router.push(href);
        } catch {
            setSubmittingError('Your preparation draft could not be saved on this device. Keep this page open and retry.');
        }
    };

    const assignmentOptions = useMemo(
        () =>
            assignments
                .filter((assignment) => (
                    assignment.cohort_subject_id
                    && assignment.subject_offering_status !== 'DROPPED_HISTORICAL'
                    && assignment.is_current_year
                    && assignment.year_readiness?.operationally_ready !== false
                ))
                .map((assignment) => ({
                    value: String(assignment.cohort_subject_id),
                    label: teachingContextLabel(assignment),
                    curriculumId: assignment.curriculum_id ?? null,
                    curriculumType: assignment.curriculum_type ?? null,
                    cohortId: assignment.cohort_id,
                })),
        [assignments]
    );
    const availableAssignmentOptions = useMemo(
        () => assignmentOptions.filter((assignment) => {
            const curriculum = typeof assignment.curriculumId === 'number'
                ? (curricula.find((entry) => entry.id === assignment.curriculumId) ?? null)
                : resolveCurriculumForType(curricula, assignment.curriculumType);
            return canCreateCurriculumWork(curriculum);
        }),
        [assignmentOptions, curricula]
    );
    const selectedAssignment = useMemo(
        () => assignmentOptions.find((assignment) => assignment.value === cohortSubjectId) ?? null,
        [assignmentOptions, cohortSubjectId]
    );
    const selectedCurriculum = useMemo(() => {
        if (!selectedAssignment) {
            return null;
        }

        if (typeof selectedAssignment.curriculumId === 'number') {
            return curricula.find((entry) => entry.id === selectedAssignment.curriculumId) ?? null;
        }

        return resolveCurriculumForType(curricula, selectedAssignment.curriculumType);
    }, [curricula, selectedAssignment]);
    const selectedSubStrandId = plannedOutcomes[0]?.sub_strand_id ?? null;
    const selectedOutcomeIds = useMemo(
        () => plannedOutcomes.map((outcome) => outcome.outcome_id),
        [plannedOutcomes],
    );
    const {
        suggestions: gapSuggestions,
        loading: gapSuggestionsLoading,
        error: gapSuggestionsError,
        reload: reloadGapSuggestions,
    } = useLessonGapSuggestions({
        cohortSubjectId: selectedCohortSubjectId,
        subStrandId: selectedSubStrandId,
        outcomeIds: selectedOutcomeIds,
    });

    useEffect(() => {
        if (
            requestedCohortSubjectId
            && availableAssignmentOptions.some((option) => option.value === requestedCohortSubjectId)
            && cohortSubjectId !== requestedCohortSubjectId
        ) {
            setCohortSubjectId(requestedCohortSubjectId);
        }
    }, [
        availableAssignmentOptions,
        cohortSubjectId,
        requestedCohortSubjectId,
    ]);

    const submitting = creatingLessonPlan || generatingLessonPlan || asyncGenerating;
    const plannedOutcomeMap = useMemo(
        () => new Map(plannedOutcomes.map((outcome) => [outcome.outcome_id, outcome])),
        [plannedOutcomes]
    );
    const completedReferenceCount = referencePages.filter((reference) => (
        reference.resource_title.trim() && reference.page_start !== '' && reference.page_end !== ''
    )).length;
    const aiGenerationAvailability = selectedCohortSubjectId && curriculumLoading
        ? null
        : curriculumContext?.ai_generation_available ?? null;
    const aiGenerationAvailable = aiGenerationAvailability === true;
    const schemeRequirement = !curriculumLoading && !curriculumError ? curriculumContext?.scheme_requirement ?? null : null;
    const entryCommand = useCreateSchemePreparation(entryId, applicationId ?? schemeRequirement?.application_id ?? null);
    useEffect(() => { setReconciliationEntry(null); setReconciliationChoices([]); setPreparationWeek(null); }, [selectedCohortSubjectId, selectedTermId, workspaceGeneration]);
    const preparationEntries = usePreparationEntries(!entryId ? schemeRequirement?.scheme_id ?? null : null,
        !entryId ? schemeRequirement?.application_id ?? null : null);
    const schemeFirstBlocked = Boolean(
        selectedCohortSubjectId
        && selectedTermId
        && schemeRequirement?.applies
        && !schemeRequirement.scheme_exists
    );
    const schemeGenerationHref = selectedCohortSubjectId
        ? `/schemes/new?${new URLSearchParams({ cohort_subject: String(selectedCohortSubjectId), term: String(selectedTermId ?? ''), returnTo: `/lesson-plans/new?cohort_subject=${selectedCohortSubjectId}` })}`
        : '/schemes/new';
    const activeErrorMessage = submittingError || createError || generateError || null;
    const errorContainerRef = useScrollIntoViewOnMessage(activeErrorMessage);
    const {
        summaryRef,
        setFieldRef,
        focusField,
        focusFirstError,
    } = useFormValidationFeedback<LessonPlanGenerationField>({
        fieldErrors,
        fieldOrder: LESSON_PLAN_GENERATION_FIELD_ORDER,
        fieldLabels: LESSON_PLAN_FIELD_LABELS,
        summaryId: 'generate-lesson-plan-validation-summary',
    });
    const guidanceSteps = [
        {
            step: 'Step 1',
            title: 'Choose class subject',
            detail: selectedCohortSubjectId && selectedTermId
                ? 'Ready'
                : 'Choose the class subject first.',
            complete: Boolean(selectedCohortSubjectId && selectedTermId),
        },
        {
            step: 'Step 2',
            title: 'Choose curriculum scope',
            detail: plannedOutcomes.length > 0
                ? `${plannedOutcomes[0]?.strand} · ${plannedOutcomes[0]?.sub_strand}`
                : 'Choose a strand and sub-strand.',
            complete: plannedOutcomes.length > 0,
        },
        {
            step: 'Step 3',
            title: 'Attach references and pages',
            detail: completedReferenceCount > 0
                ? `${completedReferenceCount} page range${completedReferenceCount === 1 ? '' : 's'} attached`
                : 'Attach the pages the draft may use.',
            complete: completedReferenceCount > 0,
        },
        {
            step: 'Step 4',
            title: 'Generate the draft',
            detail: !selectedCohortSubjectId
                ? 'Choose the class subject first.'
                : curriculumLoading || aiGenerationAvailability === null
                    ? 'Checking AI availability.'
                    : useAi && aiGenerationAvailable
                        ? 'AI-assisted draft'
                        : 'Rule-based draft',
            complete: false,
        },
    ];

    useEffect(() => {
        if (!entryId) { setPlannedOutcomes([]); setReferencePages([]); }
        setSelectedFollowUpIds([]);
    }, [cohortSubjectId, workspaceGeneration, entryId]);

    const entryPrefillIdentity = useRef<string | null>(null);
    useEffect(() => {
        if (!preparationDraft.ready || !entryContext.data || preparationDraft.storageState === 'loading' || asyncGenerating) return;
        if (entryContext.data.lesson_plan) {
            const existing = entryContext.data.lesson_plan;
            if (existing.preparation?.next_action === 'REVIEW' || existing.preparation?.next_action === 'OPEN') {
                router.replace(`/lesson-plans/${existing.id}?returnTo=${encodeURIComponent(safeReturnTo ?? '/schemes')}`);
                return;
            }
            setDraftLessonPlan({ id: existing.id, cohortSubjectId: existing.cohort_subject!, termId: existing.term!, contentRevision: existing.content_revision });
            if (existing.preparation?.next_action === 'RETRY') setSubmittingError(resolveErrorMessage(new Error(String(existing.preparation.error?.detail ?? 'Generation failed. Retry generation.')), 'Generation failed. Retry generation.'));
            if (entryPrefillIdentity.current !== preparationIdentity && !preparationDraft.hasDraft) {
                setTitle(existing.title);
                setTheme(existing.theme ?? '');
                setReferencePages(existing.selected_references.map((ref) => ({ ...ref, resource_title: ref.resource_title, page_start: ref.page_start, page_end: ref.page_end })));

            }
        }
        if (entryContext.data.cohort_subject === selectedCohortSubjectId && (!scopeValid || entryPrefillIdentity.current !== preparationIdentity)) {
            entryPrefillIdentity.current = preparationIdentity;
            if (!scopeValid && entryContext.data.planned_outcomes.length) {
                if (preparationDraft.hasDraft) setScopeNotice(true);
                setPlannedOutcomes(initialEntrySelection(entryContext.data.planned_outcomes));
            }
        }
    }, [preparationDraft.ready, scopeValid, plannedOutcomes, entryContext.data, preparationDraft.storageState, preparationDraft.hasDraft, selectedCohortSubjectId, preparationIdentity, router, safeReturnTo, asyncGenerating]);

    const { refetch: refetchEntryPreparation } = entryContext;
    const resumeJobId = entryContext.data?.lesson_plan?.preparation?.next_action === 'PROGRESS'
        ? entryContext.data.lesson_plan.preparation.job_id : null;
    useEffect(() => {
        if (!resumeJobId || entryCommand.hasPendingOperation) return;
        const captured = preparationIdentity;
        const controller = new AbortController();
        generationControllerRef.current?.abort();
        generationControllerRef.current = controller;
        setAsyncGenerating(true);
        void lessonPlanAPI.getGenerationJob(resumeJobId, controller.signal).then((initial) => pollGenerationJob({
            initial, signal: controller.signal, maxPolls: 60,
            getJob: (signal) => lessonPlanAPI.getGenerationJob(resumeJobId, signal),
            onUpdate: (job) => { if (currentPreparation.current === captured) setGenerationStatus(job.label); },
        })).then((job) => {
            if (currentPreparation.current !== captured || controller.signal.aborted) return;
            if (job.status !== 'COMPLETED' || !job.result_payload.lesson_plan) throw new Error(String(job.error_payload.detail ?? 'Generation failed. Retry generation.'));
            router.push(`/lesson-plans/${job.result_payload.lesson_plan.id}?returnTo=${encodeURIComponent(safeReturnTo ?? '/lesson-plans')}`);
        }).catch((error) => {
            if (currentPreparation.current === captured && !controller.signal.aborted) {
                setSubmittingError(resolveErrorMessage(error, 'Generation could not be confirmed. Retry to reconnect.'));
                setAsyncGenerating(false);
                void refetchEntryPreparation();
            }
        }).finally(() => { if (currentPreparation.current === captured && !controller.signal.aborted) setAsyncGenerating(false); });
        return () => controller.abort();
    }, [resumeJobId, preparationIdentity, router, safeReturnTo, entryCommand.hasPendingOperation, refetchEntryPreparation]);

    useEffect(() => {
        const relevantIds = new Set(gapSuggestions.flatMap((suggestion) => suggestion.follow_up_ids));
        setSelectedFollowUpIds((current) => current.filter((id) => relevantIds.has(id)));
    }, [gapSuggestions]);

    useEffect(() => {
        if (!entryId && cohortSubjectId && !availableAssignmentOptions.some((assignment) => assignment.value === cohortSubjectId)) {
            setCohortSubjectId('');
        }
    }, [availableAssignmentOptions, cohortSubjectId, entryId]);

    useEffect(() => {
        setSubmittingError(null);
        clearCreateError();
        clearGenerateError();
    }, [clearCreateError, clearGenerateError, cohortSubjectId, selectedTermId]);

    useEffect(() => {
        if (aiGenerationAvailability === null) {
            return;
        }

        setUseAi(aiGenerationAvailability);
    }, [aiGenerationAvailability]);

    const submitButtonDisabled = submitting || Boolean(entryId && !preparationDraft.ready) || !scopeValid || incompatibleReferences
        || Boolean(entryId && (entryContext.data?.scheme_application !== applicationId || entryContext.data?.cohort_subject !== selectedCohortSubjectId || entryContext.data?.term !== selectedTermId))
        || Boolean(entryId && (!applicationId || entryContext.isPending || entryContext.isFetching || entryContext.error || !entryContext.data))
        || followUpSelection.hasPendingOperation
        || curriculumLoading
        || Boolean(selectedCohortSubjectId && (!curriculumContext || curriculumError))
        || academicContextLoading
        || Boolean(selectedCohortSubjectId && (!selectedTermId || academicContext?.allows_new_teaching === false))
        || schemeFirstBlocked
        || (selectedCurriculum ? !canCreateCurriculumWork(selectedCurriculum) : false);

    const clearVisibleErrors = () => {
        setSubmittingError(null);
        setFieldErrors({});
        clearCreateError();
        clearGenerateError();
    };

    const updateTitle = (value: string) => {
        setTitle(value);
        setFieldErrors((current) => {
            if (!current.title) return current;
            const next = { ...current };
            delete next.title;
            return next;
        });
    };

    const upsertDraftLessonPlan = async (
        payload: LessonPlanCreatePayload,
    ): Promise<LessonPlan> => {
        if (
            draftLessonPlan
            && draftLessonPlan.cohortSubjectId === payload.cohort_subject
            && draftLessonPlan.termId === payload.term
        ) {
            const existing = await lessonPlanAPI.getById(draftLessonPlan.id);
            if (existing.preparation?.next_action !== 'CONTINUE') return existing;
            try {
                const updatePayload: LessonPlanUpdatePayload = {
                    operation_id: crypto.randomUUID(),
                    expected_revision: draftLessonPlan.contentRevision,
                    title: payload.title,
                    theme: payload.theme,
                    outcome_capture_mode: payload.outcome_capture_mode,
                    curriculum_scope: payload.curriculum_scope,
                    reference_pages: payload.reference_pages,
                };
                const updated = await lessonPlanAPI.update(draftLessonPlan.id, updatePayload);
                setDraftLessonPlan((current) => current?.id === updated.id
                    ? { ...current, contentRevision: updated.content_revision } : current);
                return updated;
            } catch (err) {
                throw err;
            }
        }

        const lessonPlan = entryId && entryContext.data
            ? await entryCommand.submit((operation_id) => ({ ...payload, operation_id,
                expected_revision: entryContext.data.scheme_revision, scheme_entry: entryId,
                scheme_application: entryContext.data.scheme_application, scheme_revision: entryContext.data.scheme_revision }))
             : schemeRequirement?.applies && preparationEntries.data && schemeRequirement.application_id
                ? await entryCommand.submit((operation_id) => ({ ...payload, operation_id,
                    expected_revision: preparationEntries.data!.revision,
                    scheme_application: schemeRequirement.application_id!,
                    scheme_revision: preparationEntries.data!.revision,
                    ...(preparationWeek ? { scheme_week: preparationWeek } : {}),
                    ...(reconciliationEntry ? { scheme_entry: reconciliationEntry } : {}) }))
                : await createLessonPlan(payload);
        setDraftLessonPlan({
            id: lessonPlan.id,
            cohortSubjectId: payload.cohort_subject,
            termId: payload.term,
            contentRevision: lessonPlan.content_revision,
        });
        return lessonPlan;
    };

    const resolveFollowUpSelection = async () => {
        if (submitting || !followUpSelection.hasPendingOperation) return;
        setSubmittingError(null);
        setAsyncGenerating(true);
        try {
            const accepted = await followUpSelection.resolvePendingOperation();
            if (accepted) router.push(`/lesson-plans/${accepted.lessonPlanId}`);
        } catch (error) {
            if ((error as ApiError)?.response?.status === 409) reloadGapSuggestions();
            setSubmittingError(resolveErrorMessage(error as ApiError, 'Unable to resolve the pending follow-up selection.'));
        } finally {
            setAsyncGenerating(false);
        }
    };

    const submitGeneration = async (requestedUseAi: boolean) => {
        const capturedPreparation = preparationIdentity;
        const assertPreparationCurrent = () => {
            if (currentPreparation.current !== capturedPreparation) throw new DOMException('Preparation context changed', 'AbortError');
        };
        if (entryId && (!applicationId || entryContext.isPending || entryContext.isFetching || entryContext.error || !entryContext.data
            || entryContext.data.scheme_application !== applicationId || entryContext.data.scheme_entry !== entryId || entryContext.data.cohort_subject !== selectedCohortSubjectId || entryContext.data.term !== selectedTermId)) {
            setSubmittingError('Return to the scheme and select the class application before preparing this lesson.');
            return;
        }
        if (!scopeValid || incompatibleReferences) {
            const errors = { curriculum_scope: incompatibleReferences ? 'Review references linked to a different topic before continuing.' : 'Choose a scope from this scheme entry.' };
            setFieldErrors(errors); focusFirstError(errors); return;
        }
        if (followUpSelection.hasPendingOperation) return;
        setSubmittingError(null);
        setGenerationStatus(null);
        clearCreateError();
        clearGenerateError();

        const validationErrors = validateLessonPlanGenerationForm({ title });
        setFieldErrors(validationErrors);
        if (hasFormFieldErrors(validationErrors)) {
            focusFirstError(validationErrors);
            return;
        }

        const trimmedTitle = title.trim();

        if (!selectedCohortSubjectId) {
            setSubmittingError('Choose the class subject before continuing.');
            return;
        }

        if (!selectedTermId || academicContext?.allows_new_teaching === false) {
            setSubmittingError(
                academicContext?.message || 'There is no active teaching term for this class subject.'
            );
            return;
        }

        if (schemeFirstBlocked) {
            void leaveForScheme(schemeGenerationHref);
            return;
        }

        if (schemeRequirement?.applies && !entryId && (!preparationEntries.data || preparationEntries.isFetching)) {
            setSubmittingError('Wait for the class scheme to load before continuing.');
            return;
        }

        if (curriculumLoading || curriculumError || !curriculumContext || !curriculumContext.supports_outcome_selection) {
            setSubmittingError('Lesson planning is not configured for this curriculum yet.');
            return;
        }

        if (plannedOutcomes.length === 0) {
            setSubmittingError('Choose a strand and sub-strand before generating the lesson plan.');
            return;
        }

        const scopeOutcome = plannedOutcomes[0];
        if (!scopeOutcome.strand_id || !scopeOutcome.sub_strand_id) {
            setSubmittingError('Choose a valid strand and sub-strand before generating the lesson plan.');
            return;
        }

        const validatedReferences = validateReferencePages(referencePages, plannedOutcomeMap, {
            requireAtLeastOne: true,
            requireOutcome: false,
        });
        if (validatedReferences.error) {
            setSubmittingError(validatedReferences.error);
            return;
        }

        let creationComplete = false;
        try {
            setAsyncGenerating(true);
            const lessonPlan = await upsertDraftLessonPlan({
                cohort_subject: selectedCohortSubjectId,
                term: selectedTermId,
                title: trimmedTitle,
                theme: theme.trim(),
                outcome_capture_mode: 'AI_REFLECTION',
                curriculum_scope: {
                    plugin: scopeOutcome.plugin,
                    strand_id: scopeOutcome.strand_id,
                    strand_name: scopeOutcome.strand,
                    sub_strand_id: scopeOutcome.sub_strand_id,
                    sub_strand_name: scopeOutcome.sub_strand,
                },
                reference_pages: validatedReferences.payload,
            });
            creationComplete = true;
            assertPreparationCurrent();
            if (lessonPlan.preparation?.next_action === 'REVIEW' || lessonPlan.preparation?.next_action === 'OPEN') {
                router.push(`/lesson-plans/${lessonPlan.id}?returnTo=${encodeURIComponent(safeReturnTo ?? '/lesson-plans')}`);
                return;
            }

            if (selectedFollowUpIds.length > 0 || lessonPlan.follow_up_selections?.length > 0) {
                const revisions = Object.assign(
                    {}, ...gapSuggestions.map((suggestion) => suggestion.follow_up_revisions),
                ) as Record<string, number>;
                await followUpSelection.submit((operationId) => ({
                    lessonPlanId: lessonPlan.id,
                    operation_id: operationId,
                    expected_revision: lessonPlan.follow_up_selection_revision ?? 0,
                    follow_up_ids: selectedFollowUpIds,
                    follow_up_revisions: Object.fromEntries(
                        selectedFollowUpIds.map((id) => [id, revisions[id]]),
                    ),
                }));
            }

            generationControllerRef.current?.abort();
            assertPreparationCurrent();
            const generationController = new AbortController();
            generationControllerRef.current = generationController;
            const queued = lessonPlan.preparation?.job_id && lessonPlan.preparation.next_action === 'PROGRESS'
                ? await lessonPlanAPI.getGenerationJob(lessonPlan.preparation.job_id, generationController.signal)
                : await generateLessonPlan(lessonPlan.id, {
                force_regenerate: false,
                use_ai: requestedUseAi,
            });

            setGenerationStatus(queued.duplicate ? 'Generation already queued.' : 'Queued.');
            const generated = await pollGenerationJob({
                initial: queued,
                maxPolls: 60,
                signal: generationController.signal,
                getJob: (signal) => lessonPlanAPI.getGenerationJob(queued.job_id, signal),
                onUpdate: (job) => currentPreparation.current === capturedPreparation && setGenerationStatus(
                    job.status === 'PROCESSING'
                        ? 'Generating...'
                        : job.status === 'QUEUED'
                            ? 'Queued.'
                            : job.status,
                ),
            });

            if (generated.status !== 'COMPLETED' || !generated.result_payload.lesson_plan) {
                const detail = typeof generated.error_payload.detail === 'string'
                    ? generated.error_payload.detail
                    : 'Generation failed. Please retry.';
                throw new Error(detail);
            }

            const completedPlan = generated.result_payload.lesson_plan;
            assertPreparationCurrent();
            emitLessonPlanDataChanged();
            const generationMode = getLessonGenerationSource(completedPlan);

            router.push(
                `/lesson-plans/${completedPlan.id}?${new URLSearchParams({
                    notice: generated.result_payload.created ? 'generated' : 'existing',
                    mode: generationMode,
                    references: String(generated.result_payload.selected_references_count ?? 0),
                    returnTo: safeReturnTo ?? '/lesson-plans',
                }).toString()}`
            );
        } catch (submitError) {
            if (currentPreparation.current !== capturedPreparation) return;
            if (submitError instanceof Error && submitError.name === 'AbortError') return;
            if (entryId) void entryContext.refetch();
            if ((submitError as ApiError)?.response?.status === 409) { reloadGapSuggestions(); if (!entryId) void preparationEntries.refetch(); }
            const choiceContext = (submitError as { response?: { data?: { error?: { code?: string; context?: { entries?: Array<{ id: number; label: string }>; lesson_plan_id?: number } } } } }).response?.data?.error;
            if (choiceContext?.code === 'scheme_preparation_exists' && Number.isInteger(choiceContext.context?.lesson_plan_id)) {
                router.push(`/lesson-plans/${choiceContext.context!.lesson_plan_id}?${new URLSearchParams({ returnTo: safeReturnTo ?? '/lesson-plans' })}`);
                return;
            }
            if (choiceContext?.code === 'scheme_preparation_choice') {
                setReconciliationChoices(choiceContext.context?.entries ?? []);
                setSubmittingError('Choose the planned lesson below, then continue preparation.');
                return;
            }
            const safeFields = extractFieldErrors((submitError as ApiError)?.response?.data);
            if (safeFields.curriculum_scope) {
                const errors = { curriculum_scope: safeFields.curriculum_scope.join(' ') };
                clearCreateError(); clearGenerateError();
                setFieldErrors(errors); focusFirstError(errors); setGenerationStatus(null); return;
            }
            const message = resolveErrorMessage(submitError as ApiError, creationComplete ? 'We could not generate the lesson plan.' : 'The lesson draft could not be saved. Review your preparation and retry.');
            // A write-time rejection may mean the application changed after preflight.
            void refetchCurriculumContext();
            setSubmittingError(message);
            setGenerationStatus(null);
        } finally {
            if (currentPreparation.current === capturedPreparation) setAsyncGenerating(false);
        }
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        await submitGeneration(useAi && aiGenerationAvailable);
    };

    if (entryCommand.hasPendingOperation && !asyncGenerating) {
        return <Card><p>Confirm the pending lesson preparation before starting another.</p>
            <Button type="button" onClick={() => void entryCommand.resolvePendingOperation().then((plan) => {
                if (plan) {
                    setDraftLessonPlan({ id: plan.id, cohortSubjectId: plan.cohort_subject!, termId: plan.term!, contentRevision: plan.content_revision });
                    if (entryId) void entryContext.refetch(); else void preparationEntries.refetch();
                }
            }).catch((error) => { setSubmittingError(resolveErrorMessage(error, 'Preparation could not be confirmed.')); if (entryId) void entryContext.refetch(); else void preparationEntries.refetch(); })}>Confirm preparation</Button>
            {submittingError ? <p role="alert">{submittingError}</p> : null}
        </Card>;
    }
    if (entryId && (entryContext.isPending || entryContext.error || !applicationId)) {
        return <Card>{entryContext.isPending && applicationId ? <LoadingSpinner message="Checking scheme preparation..." fullScreen={false} />
            : <><p role="alert">{resolveErrorMessage(entryContext.error ?? {}, 'Return to the scheme and select a class to prepare this lesson.')}</p>
                <Button type="button" onClick={() => void entryContext.refetch()}>Retry</Button>
                <Link href={safeReturnTo ?? '/schemes'}>Back to scheme</Link></>}
        </Card>;
    }
    if (followUpSelection.hasPendingOperation) {
        return (
            <Card>
                <div className="space-y-3 p-4">
                    <p>Resolve the pending follow-up selection before preparing a lesson.</p>
                    {submittingError ? <p role="alert">{submittingError}</p> : null}
                    <Button type="button" disabled={submitting} onClick={() => void resolveFollowUpSelection()}>
                        Resolve pending follow-up selection
                    </Button>
                </div>
            </Card>
        );
    }

    if (assignmentsLoading) {
        return <LoadingSpinner message="Loading teaching assignments..." fullScreen={false} />;
    }

    if (assignmentsError) {
        return (
            <ErrorState
                fullScreen={false}
                message={assignmentsError.message}
            />
        );
    }

    if (assignments.length === 0) {
        return (
            <CurriculumLifecycleAccessState
                title={isSelfManagedTeachingAdmin ? 'No class subjects configured' : 'No teaching assignment'}
                message={isSelfManagedTeachingAdmin
                    ? 'Create a current class and add at least one class subject before preparing a lesson.'
                    : 'You need an explicit class-subject teaching assignment before preparing a lesson.'}
                backHref="/lesson-plans"
                backLabel="Back to Lesson Plans"
            />
        );
    }

    if (assignments.length > 0 && availableAssignmentOptions.length === 0) {
        return (
            <CurriculumLifecycleAccessState
                title="Lesson planning is unavailable"
                message="All assigned curricula are currently blocked for new work. Historical lesson plans remain readable."
                backHref="/lesson-plans"
                backLabel="Back to Lesson Plans"
            />
        );
    }

    if (assignments.every((assignment) => !assignment.current_term)) {
        return (
            <CurriculumLifecycleAccessState
                title="No active term"
                message="Open a current teaching term before preparing or generating a lesson plan."
                backHref="/lesson-plans"
                backLabel="Back to Lesson Plans"
            />
        );
    }

    return (
        <div className="space-y-6 pb-32 md:pb-0">
            <div className="space-y-3">
                <Link href={safeReturnTo ?? '/lesson-plans'}>
                    <Button variant="ghost" size="sm">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back
                    </Button>
                </Link>

                <div>
                    <h1 className="text-2xl font-semibold theme-text">Plan a lesson</h1>
                    <p className="mt-1 theme-muted">
                        Prepare an editable draft using teacher-selected outcomes and reference pages.
                    </p>
                </div>

                {selectedCurriculum && selectedCurriculum.offering_status !== 'ACTIVE' ? (
                    <CurriculumLifecycleNotice
                        status={selectedCurriculum.offering_status}
                        surface="TEACHING"
                        title="Lesson planning status"
                    />
                ) : null}

                <div className="theme-warning-surface overflow-hidden rounded-xl">
                    <button
                        type="button"
                        onClick={() => setGuidanceOpen((current) => !current)}
                        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
                    >
                        <div className="flex min-w-0 items-start gap-3">
                            <div className="theme-surface-elevated rounded-full border p-2 text-[color:var(--color-warning)] theme-border">
                                <Info className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <p className="text-sm font-medium theme-text">
                                    How to generate a lesson plan
                                </p>
                                <p className="text-sm theme-muted">
                                    Open the quick guide when you want the teacher checklist.
                                </p>
                            </div>
                        </div>
                        {guidanceOpen ? (
                            <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--color-warning)]" />
                        ) : (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--color-warning)]" />
                        )}
                    </button>

                    {guidanceOpen ? (
                        <div className="border-t px-4 py-4 theme-border">
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                {guidanceSteps.map((item) => (
                                    <div
                                        key={item.step}
                                        className={`rounded-lg border p-4 ${
                                            item.complete
                                                ? 'theme-info-surface-strong'
                                                : 'theme-border theme-surface-elevated'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-xs font-semibold uppercase tracking-wide theme-subtle">
                                                {item.step}
                                            </span>
                                            {item.complete ? (
                                                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                                            ) : null}
                                        </div>
                                        <p className="mt-2 text-sm font-medium theme-text">{item.title}</p>
                                        <p className="mt-1 text-sm theme-muted">{item.detail}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>

            <div
                ref={errorContainerRef}
                tabIndex={-1}
                className="space-y-3 outline-none"
                aria-live="assertive"
            >
                {activeErrorMessage ? (
                    <ErrorBanner
                        message={activeErrorMessage}
                        onDismiss={clearVisibleErrors}
                    />
                ) : null}

                {generationStatus ? (
                    <div className="theme-info-surface rounded-xl p-4 text-sm theme-text">
                        {generationStatus} You can keep this page open while Scholaroscope prepares the draft.
                    </div>
                ) : null}
            </div>

            <form id="generate-lesson-plan-form" onSubmit={handleSubmit} className="space-y-6 pb-24 md:pb-0">
                <div ref={summaryRef}>
                    <FormValidationSummary
                        id="generate-lesson-plan-validation-summary"
                        title="Some fields need correction."
                        fieldErrors={fieldErrors}
                        fieldLabels={LESSON_PLAN_FIELD_LABELS}
                        onFieldClick={focusField}
                    />
                </div>

                <Card className="theme-card-muted">
                    <div className="space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-sm font-medium theme-text">
                                <BookOpen className="h-4 w-4 theme-subtle" />
                                Lesson context
                            </div>
                            <span className="theme-surface-elevated rounded-full border px-2.5 py-1 text-xs font-medium theme-border theme-muted">
                                {selectedCohortSubjectId && selectedTermId ? 'Ready' : 'Required'}
                            </span>
                        </div>

                        <div className="grid gap-4">
                            <Select
                                label="Class subject"
                                disabled={Boolean(entryId)}
                                value={cohortSubjectId}
                                onChange={(event) => { setRequestedTermId(null); setCohortSubjectId(event.target.value); }}
                                options={[
                                    { value: '', label: 'Choose class subject' },
                                    ...availableAssignmentOptions,
                                ]}
                            />
                            {!entryId && planningTerms.data ? <Select label="Term" value={String(selectedTermId ?? '')}
                                onChange={(event) => setRequestedTermId(Number(event.target.value) || null)}
                                options={planningTerms.data.map((term) => ({ value: String(term.id), label: term.name }))} /> : null}
                            {!entryId && preparationEntries.data ? <Select label="Preparation week" value={preparationWeek ? String(preparationWeek) : ''}
                                onChange={event => { setPreparationWeek(Number(event.target.value) || null); setReconciliationEntry(null); setReconciliationChoices([]); }}
                                options={[{ value: '', label: 'Current teaching week (calendar)' }, ...(preparationEntries.data.calendar_weeks ?? []).filter(week => week.can_prepare).map(week => ({ value: String(week.id), label: `${week.start_date} - ${week.end_date}` }))]} /> : null}
                            {!entryId && reconciliationChoices.length > 0 ? <Select
                                label="Which planned lesson are you preparing?"
                                value={String(reconciliationEntry ?? '')}
                                onChange={(event) => setReconciliationEntry(Number(event.target.value) || null)}
                                options={[{ value: '', label: 'Choose a planned lesson' }, ...reconciliationChoices.map((row) => ({ value: String(row.id), label: row.label }))]} /> : null}
                            {!entryId && preparationEntries.error ? <Button type="button" onClick={() => void preparationEntries.refetch()}>Retry loading class scheme</Button> : null}

                        </div>

                        {selectedCohortSubjectId && !academicContextLoading && !selectedTermId ? (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                {academicContextError instanceof Error
                                    ? academicContextError.message
                                    : academicContext?.message ?? 'No valid current teaching term is available for this class subject.'}
                            </div>
                        ) : null}

                        <Input
                            ref={setFieldRef('title')}
                            label="Lesson title"
                            value={title}
                            onChange={(event) => updateTitle(event.target.value)}
                            placeholder="e.g. Fractions and equivalent parts"
                            required
                            error={getFormFieldErrorMessage(fieldErrors.title)}
                        />
                        <Input
                            label="Theme (optional)"
                            value={theme}
                            onChange={(event) => setTheme(event.target.value)}
                            placeholder="A narrower instructional focus, if useful"
                        />

                        {schemeFirstBlocked ? (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-1">
                                        <p className="font-medium">First document required: Scheme of Work</p>
                                        <p>{schemeRequirement?.message || 'This class subject needs a scheme of work before you prepare a lesson.'}</p>
                                    </div>
                                    {schemeRequirement?.reusable_schemes?.map((scheme) => (
                                        <Link key={scheme.id} onClick={(event) => { event.preventDefault(); void leaveForScheme(event.currentTarget.getAttribute('href')!); }} href={`/schemes/${scheme.id}?${new URLSearchParams({ share: '1', cohort_subject: String(selectedCohortSubjectId), term: String(selectedTermId), returnTo: `/lesson-plans/new?cohort_subject=${selectedCohortSubjectId}` })}`}>
                                            Use an existing scheme: {scheme.title}
                                        </Link>
                                    ))}
                                    {schemeRequirement?.can_create_scheme !== false ? <Link href={schemeGenerationHref} onClick={(event) => { event.preventDefault(); void leaveForScheme(schemeGenerationHref); }}>
                                        <Button type="button" variant="secondary">
                                            Create a scheme
                                        </Button>
                                    </Link> : null}
                                </div>
                            </div>
                        ) : null}
                    </div>
                </Card>

                {selectedCohortSubjectId && !schemeFirstBlocked ? (
                    curriculumLoading ? (
                        <Card>
                            <LoadingSpinner message="Loading lesson planning setup..." fullScreen={false} />
                        </Card>
                    ) : curriculumError ? (
                        <Card className="theme-danger-surface">
                            <p className="text-sm theme-text">{curriculumError}</p>
                            <Button type="button" onClick={() => void refetchCurriculumContext()}>Retry scheme check</Button>
                        </Card>
                    ) : curriculumContext ? (
                        <div ref={setFieldRef('curriculum_scope')} tabIndex={-1}>
                        {entryId && (entryContext.data?.cohort_subject !== selectedCohortSubjectId || entryContext.data?.term !== selectedTermId || entryContext.data?.scheme_application !== applicationId) ? <p role="alert">The teaching context does not match this scheme application. Return to the scheme and reopen preparation for the selected class.</p> : null}
                        {scopeNotice ? <p role="status">Saved curriculum selection was corrected to this scheme entry. Your text and references were preserved.</p> : null}
                        {incompatibleReferences ? <p role="alert">Review references linked to a different topic. Their original alignment has been preserved.</p> : null}
                        {fieldErrors.curriculum_scope ? <p role="alert">{getFormFieldErrorMessage(fieldErrors.curriculum_scope)}</p> : null}
                        <LessonPlanOutcomeProviderSlot
                            entryConstraint={entryId && !flexibleEntry ? { outcomes: entryOutcomes ?? [] } : undefined}
                            cohortSubjectId={selectedCohortSubjectId}
                            context={curriculumContext}
                            plannedOutcomes={plannedOutcomes}
                            onPlannedOutcomesChange={setPlannedOutcomes}
                            referencePages={referencePages}
                            onReferencePagesChange={setReferencePages}
                        /></div>
                    ) : null
                ) : null}

                {selectedCohortSubjectId && selectedSubStrandId && !schemeFirstBlocked ? (
                    <Card>
                        <div className="space-y-4">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div>
                                    <h2 className="text-base font-semibold theme-text">Confirmed learning gaps</h2>
                                    <p className="mt-1 text-sm theme-muted">
                                        Up to three relevant groups are shown. Preparation can continue without selecting one.
                                    </p>
                                </div>
                                {selectedAssignment ? (
                                    <Link
                                        className="text-sm font-medium text-blue-700 hover:underline"
                                        href={`/reports/instructor/cohort-subjects/${selectedCohortSubjectId}/class-report?returnTo=${encodeURIComponent('/lesson-plans/new')}`}
                                    >
                                        Full class-subject list
                                    </Link>
                                ) : null}
                            </div>

                            {gapSuggestionsLoading ? (
                                <LoadingSpinner message="Loading confirmed gaps..." fullScreen={false} />
                            ) : gapSuggestionsError ? (
                                <p className="text-sm theme-muted">
                                    {gapSuggestionsError} You can still prepare this lesson.
                                </p>
                            ) : gapSuggestions.length === 0 ? (
                                <p className="text-sm theme-muted">No confirmed gaps match this lesson scope.</p>
                            ) : (
                                <div className="space-y-3">
                                    {gapSuggestions.map((suggestion) => {
                                        const checked = suggestion.follow_up_ids.every((id) => selectedFollowUpIds.includes(id));
                                        return (
                                            <div key={`${suggestion.learning_outcome_id}:${suggestion.grouping_key}`} className="theme-card-muted rounded-lg border p-4 theme-border">
                                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                    <div className="space-y-1">
                                                        <p className="font-medium theme-text">{suggestion.specific_skill}</p>
                                                        <p className="text-sm theme-muted">{suggestion.reason}</p>
                                                        <p className="text-sm theme-muted">
                                                            {suggestion.affected_learner_count} learner{suggestion.affected_learner_count === 1 ? '' : 's'} still need a check
                                                            {suggestion.observed_denominator
                                                                ? ` out of ${suggestion.observed_denominator} observed`
                                                                : ''}
                                                            {suggestion.already_planned ? ' · Follow-up already planned' : ''}
                                                        </p>
                                                    </div>
                                                    <label className="flex items-center gap-2 text-sm font-medium theme-text">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(event) => {
                                                                setSelectedFollowUpIds((current) => {
                                                                    const ids = new Set(current);
                                                                    suggestion.follow_up_ids.forEach((id) => {
                                                                        if (event.target.checked) ids.add(id);
                                                                        else ids.delete(id);
                                                                    });
                                                                    return Array.from(ids).sort((a, b) => a - b);
                                                                });
                                                            }}
                                                            className="theme-checkbox theme-border h-4 w-4 rounded"
                                                        />
                                                        Follow up in this lesson
                                                    </label>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </Card>
                ) : null}

                {!schemeFirstBlocked ? (
                    <Card className="theme-card-muted">
                        <div className="space-y-5">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-sm font-medium theme-text">
                                    <CalendarClock className="h-4 w-4 theme-subtle" />
                                    Generate draft
                                </div>
                                <span className="theme-surface-elevated rounded-full border px-2.5 py-1 text-xs font-medium theme-border theme-muted">
                                    {completedReferenceCount} reference{completedReferenceCount === 1 ? '' : 's'}
                                </span>
                            </div>

                            <div className="theme-info-surface rounded-lg p-4 text-sm theme-muted">
                                AI creates a draft, not a final lesson plan. The plan stays editable, and the outcomes and references you choose constrain what the draft may use.
                            </div>

                            <label className="theme-card flex items-start gap-3 rounded-lg p-4">
                                <input
                                    type="checkbox"
                                    checked={useAi}
                                    onChange={(event) => setUseAi(event.target.checked)}
                                    disabled={
                                        !selectedCohortSubjectId
                                        || curriculumLoading
                                        || Boolean(selectedCohortSubjectId && (!curriculumContext || curriculumError))
                                        || !aiGenerationAvailable
                                    }
                                    className="theme-checkbox theme-border mt-1 h-4 w-4 rounded"
                                />
                                <span className="space-y-1 text-sm theme-text">
                                    <span className="flex items-center gap-2 font-medium theme-text">
                                        <Bot className="h-4 w-4 theme-subtle" />
                                        Use AI-assisted drafting
                                    </span>
                                    <span className="block theme-muted">
                                        {!selectedCohortSubjectId
                                            ? 'Choose a class subject to check whether AI-assisted drafting is available.'
                                            : curriculumLoading || aiGenerationAvailability === null
                                                ? 'Checking AI-assisted drafting availability for this class subject.'
                                                : aiGenerationAvailable
                                            ? 'AI uses only the selected outcomes and reference pages you attached.'
                                            : 'AI-assisted drafting is not configured right now. You can still generate a lesson plan without AI.'}
                                    </span>
                                </span>
                            </label>
                        </div>
                    </Card>
                ) : null}

                {!schemeFirstBlocked ? (
                    <div className="hidden justify-end md:flex">
                        <Button type="submit" disabled={submitButtonDisabled}>
                            {submitting ? (generationStatus ?? 'Queueing...') : entryContext.data?.lesson_plan?.preparation?.next_action === 'RETRY' ? 'Retry generation' : 'Generate lesson plan'}
                        </Button>
                    </div>
                ) : null}
            </form>

            {!schemeFirstBlocked ? (
                <div className="theme-surface-elevated fixed inset-x-0 bottom-0 z-30 border-t px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:hidden theme-border">
                    <div className="mx-auto max-w-6xl space-y-3">
                        <Button
                            type="submit"
                            form="generate-lesson-plan-form"
                            className="w-full"
                            disabled={submitButtonDisabled}
                        >
                            {submitting ? (generationStatus ?? 'Queueing...') : entryContext.data?.lesson_plan?.preparation?.next_action === 'RETRY' ? 'Retry generation' : 'Generate lesson plan'}
                        </Button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
