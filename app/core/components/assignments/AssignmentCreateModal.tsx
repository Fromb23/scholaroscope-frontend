'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Modal from '@/app/components/ui/Modal';
import { Button } from '@/app/components/ui/Button';
import { ActionStateBanner } from '@/app/components/ui/actions';
import { resolveAssignmentError, type AppError } from '@/app/core/errors';
import { InlineActionError } from '@/app/components/ui/errors';
import { Input } from '@/app/components/ui/Input';
import { Select } from '@/app/components/ui/Select';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { AssignmentOptionCards } from '@/app/core/components/assignments/AssignmentOptionCards';
import {
    getAssignmentAudienceOptions,
    getDefaultTeacherAssignmentAudienceChoice,
    toAssignmentRecipientMode,
    type TeacherAssignmentAudienceChoice,
} from '@/app/core/components/assignments/assignmentAudienceOptions';
import {
    getAssignmentParticipatingCohortCount,
    usesExpandedSessionScope,
} from '@/app/core/components/assignments/assignmentUtils';
import { useCohortEnrolledStudents } from '@/app/core/hooks/useCohortStudents';
import { useCreateAssignment, useUpdateAssignment } from '@/app/core/hooks/useAssignments';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { useRubricScales } from '@/app/core/hooks/useAssessments';
import { useTerms } from '@/app/core/hooks/useAcademic';
import { getAssessmentObjectiveProvider } from '@/app/core/registry/assessmentObjectiveProviders';
import { assignmentsAPI } from '@/app/core/api/assignments';
import { useAuth } from '@/app/context/AuthContext';
import {
    canManageReportPolicyAuthoring,
    getReportPolicyAuthoringMode,
} from '@/app/core/lib/workspaces';
import type { CohortSubject } from '@/app/core/types/academic';
import type { AcademicPolicyBrief } from '@/app/core/types/policyGuidance';
import type {
    Assignment,
    AssignmentAttachmentSlot,
    AssignmentDeliveryMode,
    AssignmentCreatePayload,
    AssignmentEvaluationType,
    AssignmentOutcomeCreatePayload,
    AssignmentUpdatePayload,
} from '@/app/core/types/assignments';


function makeAssignmentValidationError(message: string): AppError {
    return {
        kind: 'validation',
        title: 'Assignment details need correction.',
        message,
        retryable: false,
        severity: 'warning',
        actionLabel: 'Review fields',
    };
}

interface AssignmentCreateModalProps {
    isOpen: boolean;
    onClose: () => void;
    cohortId: number;
    cohortCurriculumId?: number | null;
    cohortSubjects: CohortSubject[];
    defaultCohortSubjectId?: number | null;
    assignment?: Assignment | null;
    linkedSessionId?: number | null;
    linkedSessionTitle?: string | null;
    mode?: 'full' | 'lesson_preparation' | 'quick_follow_up';
    onSaved?: (assignment: Assignment) => void;
}

interface OutcomeDraft {
    curriculum_context?: Record<string, unknown>;
    outcome_key: string;
    outcome_label: string;
    plugin: string;
    weight: string;
}

interface AttachmentOption {
    key: string;
    label: string;
    acceptedTypes: string[];
}

const EVALUATION_OPTIONS: Array<{ value: AssignmentEvaluationType; label: string }> = [
    { value: 'NUMERIC', label: 'Numeric' },
    { value: 'RUBRIC', label: 'Rubric' },
    { value: 'DESCRIPTIVE', label: 'Descriptive' },
    { value: 'COMPETENCY', label: 'Competency' },
];

const DELIVERY_MODE_OPTIONS: Array<{ value: AssignmentDeliveryMode; label: string }> = [
    { value: 'INDIVIDUAL', label: 'Individual learners' },
    { value: 'GROUP', label: 'Group work' },
];

type AssignmentTaskType = 'ASSIGNMENT' | 'PROJECT' | 'PRACTICAL';

const BASE_TASK_TYPE_OPTIONS: Array<{ value: AssignmentTaskType; label: string }> = [
    { value: 'ASSIGNMENT', label: 'Assignment' },
    { value: 'PROJECT', label: 'Project' },
    { value: 'PRACTICAL', label: 'Practical' },
];

const ATTACHMENT_OPTIONS: AttachmentOption[] = [
    { key: 'photos_images', label: 'Photos/images', acceptedTypes: ['image'] },
    { key: 'pdf_document', label: 'PDF/document', acceptedTypes: ['pdf', 'document'] },
    { key: 'video', label: 'Video', acceptedTypes: ['video'] },
    { key: 'audio', label: 'Audio', acceptedTypes: ['audio'] },
    { key: 'portfolio_artifact', label: 'Portfolio/artifact', acceptedTypes: ['portfolio', 'artifact'] },
    { key: 'other_evidence', label: 'Other', acceptedTypes: ['other'] },
];

function toDateTimeLocalValue(value: string | null | undefined): string {
    if (!value) return '';

    const parsedValue = new Date(value);
    if (Number.isNaN(parsedValue.getTime())) return '';

    const offset = parsedValue.getTimezoneOffset();
    return new Date(parsedValue.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function fromDateTimeLocalValue(value: string): string | null {
    if (!value) return null;
    return new Date(value).toISOString();
}

function buildInitialOutcomes(assignment?: Assignment | null): OutcomeDraft[] {
    if (!assignment || assignment.outcomes.length === 0) {
        return [];
    }

    return assignment.outcomes.map((outcome) => ({
        outcome_key: outcome.outcome_key,
        outcome_label: outcome.outcome_label,
        plugin: outcome.plugin ?? '',
        weight: String(outcome.weight),
        curriculum_context: outcome.curriculum_context,
    }));
}

function buildInitialAttachmentOptionKeys(assignment?: Assignment | null): string[] {
    if (!assignment?.attachment_slots?.length) return [];

    return ATTACHMENT_OPTIONS
        .filter((option) => assignment.attachment_slots.some((slot) => (
            slot.key === option.key
            || option.acceptedTypes.some((acceptedType) => slot.accepted_types?.includes(acceptedType))
        )))
        .map((option) => option.key);
}

function buildAttachmentSlots(selectedKeys: string[]): AssignmentAttachmentSlot[] {
    return ATTACHMENT_OPTIONS
        .filter((option) => selectedKeys.includes(option.key))
        .map((option) => ({
            key: option.key,
            label: option.label,
            required: true,
            accepted_types: option.acceptedTypes,
            max_files: option.key === 'photos_images' || option.key === 'portfolio_artifact' ? 3 : 1,
        }));
}

export function AssignmentCreateModal({
    isOpen,
    onClose,
    cohortId,
    cohortCurriculumId,
    cohortSubjects,
    defaultCohortSubjectId = null,
    assignment = null,
    linkedSessionId = null,
    linkedSessionTitle = null,
    mode = 'full',
    onSaved,
}: AssignmentCreateModalProps) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user, capabilities } = useAuth();
    const createMutation = useCreateAssignment();
    const createCommand = useProtectedCommand<AssignmentCreatePayload & {
        operation_id: string; expected_revision: number;
    }, Assignment>({
        domain: 'assignment-authoring-create',
        recordId: assignment ? null : `new:${cohortId}:${linkedSessionId ?? 'none'}`,
        enabled: isOpen,
        execute: (command) => createMutation.mutateAsync(command),
    });
    const updateMutation = useUpdateAssignment(assignment?.cohort_subject ?? null);
    const authoringCommand = useProtectedCommand<AssignmentUpdatePayload & {
        operation_id: string; expected_revision: number;
    }, Assignment>({
        domain: 'assignment-authoring', recordId: assignment?.id ?? null,
        execute: (command) => updateMutation.mutateAsync({ id: assignment!.id, data: command }),
    });
    const { rubricScales, loading: rubricScalesLoading } = useRubricScales(
        cohortCurriculumId ?? undefined
    );
    const { terms } = useTerms(cohortSubjects[0]?.academic_year_id);
    const learnersQuery = useCohortEnrolledStudents(cohortId);
    const isEditMode = Boolean(assignment);
    const resolvedLinkedSessionId = isEditMode
        ? assignment?.created_from_session ?? null
        : linkedSessionId;
    const resolvedLinkedSessionTitle = isEditMode
        ? assignment?.created_from_session_title ?? null
        : linkedSessionTitle;
    const hasLinkedLesson = resolvedLinkedSessionId != null;
    const audienceOptions = useMemo(
        () => getAssignmentAudienceOptions(hasLinkedLesson),
        [hasLinkedLesson]
    );
    const participatingCohortCount = useMemo(
        () => getAssignmentParticipatingCohortCount(assignment?.curriculum_context),
        [assignment?.curriculum_context]
    );
    const showSessionScopeNote = Boolean(
        assignment && usesExpandedSessionScope(assignment)
    );
    const isLessonPreparationMode = mode === 'lesson_preparation';
    const isQuickFollowUpMode = mode === 'quick_follow_up';
    const isFullMode = mode === 'full';
    const reportPolicyAuthoringMode = useMemo(
        () => getReportPolicyAuthoringMode(capabilities),
        [capabilities]
    );
    const canManageReportPolicySetup = canManageReportPolicyAuthoring({
        user,
        capabilities,
        authoringMode: reportPolicyAuthoringMode,
    });
    const policySetupHref = useMemo(() => {
        const query = searchParams.toString();
        const returnTo = query ? `${pathname}?${query}` : pathname;
        return `/reports/policies?returnTo=${encodeURIComponent(returnTo)}`;
    }, [pathname, searchParams]);

    const sortedSubjects = useMemo(() => (
        [...cohortSubjects].sort((left, right) => left.subject_name.localeCompare(right.subject_name))
    ), [cohortSubjects]);
    const [cohortSubjectId, setCohortSubjectId] = useState('');
    const [title, setTitle] = useState('');
    const [instructions, setInstructions] = useState('');
    const [termId, setTermId] = useState('');
    const errorSummaryRef = useRef<HTMLDivElement | null>(null);
    const termSelectRef = useRef<HTMLSelectElement | null>(null);
    const modalBodyRef = useRef<HTMLDivElement | null>(null);
    const [taskType, setTaskType] = useState<AssignmentTaskType>('ASSIGNMENT');
    const [reportCounting, setReportCounting] = useState(false);
    const [startsAt, setStartsAt] = useState('');
    const [dueAt, setDueAt] = useState('');
    const [deliveryMode, setDeliveryMode] = useState<AssignmentDeliveryMode>('INDIVIDUAL');
    const [evaluationType, setEvaluationType] = useState<AssignmentEvaluationType>('NUMERIC');
    const [totalMarks, setTotalMarks] = useState('');
    const [rubricScaleId, setRubricScaleId] = useState('');
    const [audienceChoice, setAudienceChoice] = useState<TeacherAssignmentAudienceChoice>(
        getDefaultTeacherAssignmentAudienceChoice(hasLinkedLesson)
    );
    const [publishNow, setPublishNow] = useState(false);
    const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
    const [learnerSearch, setLearnerSearch] = useState('');
    const [outcomes, setOutcomes] = useState<OutcomeDraft[]>([]);
    const [requiresAttachments, setRequiresAttachments] = useState(false);
    const [attachmentOptionKeys, setAttachmentOptionKeys] = useState<string[]>([]);
    const [formError, setFormError] = useState<AppError | null>(null);
    const [policyGuidance, setPolicyGuidance] = useState<AcademicPolicyBrief | null>(null);
    const [policyGuidanceLoading, setPolicyGuidanceLoading] = useState(false);
    const [policyGuidanceError, setPolicyGuidanceError] = useState<string | null>(null);
    const [policyGuidanceCode, setPolicyGuidanceCode] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (!isOpen) return;

        setCohortSubjectId(
            assignment
                ? String(assignment.cohort_subject)
                : defaultCohortSubjectId
                    ? String(defaultCohortSubjectId)
                    : (sortedSubjects.length === 1 ? String(sortedSubjects[0].id) : '')
        );
        setTitle(assignment?.title ?? '');
        setInstructions(assignment?.instructions ?? '');
        setTermId(
            assignment?.curriculum_context?.term_id || assignment?.curriculum_context?.term
                ? String(assignment.curriculum_context.term_id ?? assignment.curriculum_context.term)
                : ''
        );
        setTaskType(
            String(assignment?.curriculum_context?.task_type ?? 'ASSIGNMENT').toUpperCase() as AssignmentTaskType
        );
        setReportCounting(Boolean(
            assignment?.counts_in_official_reports
            ?? assignment?.curriculum_context?.report_counting
            ?? assignment?.curriculum_context?.counts_for_reports
            ?? false
        ));
        setStartsAt(toDateTimeLocalValue(assignment?.starts_at));
        setDueAt(toDateTimeLocalValue(assignment?.due_at));
        setDeliveryMode(assignment?.delivery_mode ?? 'INDIVIDUAL');
        setEvaluationType(assignment?.evaluation_type ?? 'NUMERIC');
        setTotalMarks(assignment?.total_marks != null ? String(assignment.total_marks) : '');
        setRubricScaleId(assignment?.rubric_scale != null ? String(assignment.rubric_scale) : '');
        setAudienceChoice(getDefaultTeacherAssignmentAudienceChoice(hasLinkedLesson));
        setPublishNow(false);
        setSelectedStudentIds([]);
        setLearnerSearch('');
        setOutcomes(buildInitialOutcomes(assignment));
        setRequiresAttachments(Boolean(assignment?.requires_attachments));
        setAttachmentOptionKeys(buildInitialAttachmentOptionKeys(assignment));
        setFormError(null);
        setPolicyGuidance(null);
        setPolicyGuidanceError(null);
        setPolicyGuidanceCode(undefined);
    }, [assignment, defaultCohortSubjectId, hasLinkedLesson, isOpen, sortedSubjects]);

    const filteredLearners = useMemo(() => {
        const normalizedSearch = learnerSearch.trim().toLowerCase();

        return (learnersQuery.data?.students ?? []).filter((learner) => {
            if (!normalizedSearch) return true;

            return (
                learner.full_name.toLowerCase().includes(normalizedSearch)
                || learner.admission_number.toLowerCase().includes(normalizedSearch)
            );
        });
    }, [learnerSearch, learnersQuery.data?.students]);

    const saving = createMutation.isPending || updateMutation.isPending;

    const selectedSubject = useMemo(() => (
        sortedSubjects.find((subject) => String(subject.id) === cohortSubjectId) ?? null
    ), [cohortSubjectId, sortedSubjects]);
    const ContentSelector = selectedSubject?.subject_source
        ? getAssessmentObjectiveProvider(selectedSubject.subject_source)?.ObjectiveSelector ?? null
        : null;
    const taskTypeOptions = useMemo(() => {
        if (!policyGuidance) {
            return BASE_TASK_TYPE_OPTIONS;
        }

        return BASE_TASK_TYPE_OPTIONS.filter((option) => {
            if (option.value === 'ASSIGNMENT') return true;
            if (option.value === 'PROJECT') return Boolean(policyGuidance.include_projects);
            if (option.value === 'PRACTICAL') return Boolean(policyGuidance.include_practicals);
            return false;
        });
    }, [policyGuidance]);
    const selectedTaskTypeAllowed = taskTypeOptions.some((option) => option.value === taskType);
    const policyDisabledReason = policyGuidance?.disabled_reason ?? policyGuidance?.blocked_reason ?? policyGuidanceCode ?? null;
    const policyUserMessage = policyGuidance?.user_message ?? policyGuidance?.message ?? null;
    const assignmentPracticeOnly = policyGuidance?.reporting_mode === 'practice_only';
    const officialAssignmentBlocked = policyDisabledReason === 'assignment_report_policy_incompatible'
        || Boolean(policyGuidanceError?.includes('does not count assignments'));
    const termFieldError = formError?.kind === 'validation'
        && !termId
        && formError.message.toLowerCase().includes('term')
        ? formError.message
        : undefined;

    useEffect(() => {
        if (!formError || !isOpen) return;
        window.requestAnimationFrame(() => {
            modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            errorSummaryRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
            if (termFieldError) {
                termSelectRef.current?.focus({ preventScroll: true });
                return;
            }
            errorSummaryRef.current?.focus({ preventScroll: true });
        });
    }, [formError, isOpen, termFieldError]);

    useEffect(() => {
        if (termId && termFieldError) {
            setFormError(null);
        }
    }, [termFieldError, termId]);

    useEffect(() => {
        if (!selectedTaskTypeAllowed) {
            setTaskType('ASSIGNMENT');
        }
    }, [selectedTaskTypeAllowed]);

    useEffect(() => {
        if (!isOpen || !selectedSubject || !termId || !cohortSubjectId) {
            setPolicyGuidance(null);
            setPolicyGuidanceError(null);
            setPolicyGuidanceCode(undefined);
            setPolicyGuidanceLoading(false);
            return;
        }

        let cancelled = false;
        setPolicyGuidanceLoading(true);
        setPolicyGuidanceError(null);
        setPolicyGuidanceCode(undefined);

        assignmentsAPI.getPolicyGuidance({
            term: Number(termId),
            cohort_subject: Number(cohortSubjectId),
            task_type: taskType,
            report_counting: reportCounting,
        }).then((guidance) => {
            if (!cancelled) {
                setPolicyGuidance(guidance);
                const disabledReason = guidance.disabled_reason ?? guidance.blocked_reason ?? null;
                if (guidance.policy_ready === false || disabledReason) {
                    setPolicyGuidanceCode(disabledReason ?? 'policy_required');
                    setPolicyGuidanceError(
                        canManageReportPolicySetup
                            ? guidance.user_message ?? guidance.message ?? 'No effective report policy exists for this subject and term.'
                            : guidance.user_message ?? 'Assignment creation is unavailable for this term because your school has not completed report policy setup. Contact your academic admin.',
                    );
                    return;
                }
                setPolicyGuidanceCode(undefined);
                if (guidance.reporting_mode === 'practice_only' && reportCounting) {
                    setReportCounting(false);
                }
            }
        }).catch((error) => {
            if (cancelled) return;
            const resolved = resolveAssignmentError(error, {
                action: 'load',
                entityLabel: 'assignment policy guidance',
                role: canManageReportPolicySetup ? 'ADMIN' : 'INSTRUCTOR',
            });
            setPolicyGuidance(null);
            setPolicyGuidanceCode(resolved.serverCode);
            setPolicyGuidanceError(
                resolved.serverCode === 'policy_required'
                    ? (
                        canManageReportPolicySetup
                            ? 'No effective report policy exists for this subject and term.'
                            : 'Assignment creation is unavailable for this term because your school has not completed report policy setup. Contact your academic admin.'
                    )
                    : resolved.message,
            );
        }).finally(() => {
            if (!cancelled) {
                setPolicyGuidanceLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [
        cohortSubjectId,
        canManageReportPolicySetup,
        isOpen,
        reportCounting,
        selectedSubject,
        taskType,
        termId,
    ]);

    const handleToggleStudent = (studentId: number) => {
        setSelectedStudentIds((previous) => (
            previous.includes(studentId)
                ? previous.filter((id) => id !== studentId)
                : [...previous, studentId]
        ));
    };

    const addOutcome = () => {
        setOutcomes((previous) => [
            ...previous,
            {
                outcome_key: '',
                outcome_label: '',
                plugin: '',
                weight: '',
            },
        ]);
    };

    const updateOutcome = (index: number, field: keyof OutcomeDraft, value: string) => {
        setOutcomes((previous) => previous.map((outcome, outcomeIndex) => (
            outcomeIndex === index
                ? { ...outcome, [field]: value }
                : outcome
        )));
    };

    const removeOutcome = (index: number) => {
        setOutcomes((previous) => previous.filter((_, outcomeIndex) => outcomeIndex !== index));
    };

    const toggleAttachmentOption = (key: string) => {
        setAttachmentOptionKeys((previous) => (
            previous.includes(key)
                ? previous.filter((value) => value !== key)
                : [...previous, key]
        ));
    };

    const validateAndBuildOutcomes = (): AssignmentOutcomeCreatePayload[] | null => {
        const normalizedOutcomes = outcomes
            .map((outcome) => ({
                outcome_key: outcome.outcome_key.trim(),
                outcome_label: outcome.outcome_label.trim(),
                plugin: outcome.plugin.trim(),
                weight: outcome.weight.trim(),
                curriculum_context: outcome.curriculum_context,
            }))
            .filter((outcome) => (
                outcome.outcome_key
                || outcome.outcome_label
                || outcome.plugin
                || outcome.weight
            ));

        for (const outcome of normalizedOutcomes) {
            if (!outcome.outcome_key || !outcome.outcome_label) {
                setFormError(makeAssignmentValidationError('Each outcome needs both an outcome key and an outcome label.'));
                return null;
            }

            if (outcome.weight && Number.isNaN(Number(outcome.weight))) {
                setFormError(makeAssignmentValidationError('Outcome weight must be a valid number.'));
                return null;
            }
        }

        return normalizedOutcomes.map((outcome) => ({
            outcome_key: outcome.outcome_key,
            outcome_label: outcome.outcome_label,
            plugin: outcome.plugin || null,
            weight: outcome.weight ? Number(outcome.weight) : 1,
            curriculum_context: outcome.curriculum_context,
        }));
    };

    const handleSubmit = async () => {
        setFormError(null);

        if (!cohortSubjectId) {
            setFormError(makeAssignmentValidationError('Select a subject group before saving the assignment.'));
            return;
        }

        if (!termId) {
            setFormError(makeAssignmentValidationError('Select a term before creating this assignment.'));
            return;
        }

        if (reportCounting && termId && (policyGuidanceLoading || policyGuidanceError)) {
            setFormError(makeAssignmentValidationError(
                policyGuidanceError ?? 'Wait for active policy guidance before saving the assignment.',
            ));
            return;
        }

        if (!title.trim()) {
            setFormError(makeAssignmentValidationError('Assignment title is required.'));
            return;
        }

        if (startsAt && dueAt && new Date(dueAt).getTime() < new Date(startsAt).getTime()) {
            setFormError(makeAssignmentValidationError('Due date must be after the start date.'));
            return;
        }

        if (evaluationType === 'NUMERIC' && !totalMarks) {
            setFormError(makeAssignmentValidationError('Total marks are required for numeric assignments.'));
            return;
        }

        if (evaluationType === 'RUBRIC' && !rubricScaleId) {
            setFormError(makeAssignmentValidationError('Select a rubric scale for rubric assignments.'));
            return;
        }

        if (publishNow && deliveryMode === 'INDIVIDUAL' && audienceChoice === 'selected_learners' && selectedStudentIds.length === 0) {
            setFormError(makeAssignmentValidationError('Select at least one learner before publishing this assignment.'));
            return;
        }

        if (requiresAttachments && attachmentOptionKeys.length === 0) {
            setFormError(makeAssignmentValidationError('Select at least one attachment or evidence type.'));
            return;
        }

        const normalizedOutcomes = validateAndBuildOutcomes();
        if (normalizedOutcomes === null) {
            return;
        }

        const curriculumContext = {
            ...(assignment?.curriculum_context ?? {}),
            ...(termId ? { term_id: Number(termId), term: Number(termId) } : {}),
            task_type: taskType,
            report_counting: reportCounting,
            counts_for_reports: reportCounting,
        };

        const mutablePayload = {
            title: title.trim(),
            instructions: instructions.trim(),
            starts_at: fromDateTimeLocalValue(startsAt),
            due_at: fromDateTimeLocalValue(dueAt),
            delivery_mode: deliveryMode,
            evaluation_type: evaluationType,
            total_marks: evaluationType === 'NUMERIC' && totalMarks ? Number(totalMarks) : null,
            rubric_scale: evaluationType === 'RUBRIC' && rubricScaleId ? Number(rubricScaleId) : null,
            outcomes: normalizedOutcomes,
            requires_attachments: requiresAttachments,
            attachment_policy: requiresAttachments ? 'REQUIRED' as const : 'NONE' as const,
            attachment_slots: requiresAttachments ? buildAttachmentSlots(attachmentOptionKeys) : [],
            curriculum_context: curriculumContext,
        };

        try {
            let savedAssignment: Assignment;

            if (isEditMode && assignment) {
                const payload: AssignmentUpdatePayload = {
                    ...mutablePayload,
                    ...(assignment.status === 'DRAFT'
                        ? {
                            cohort_subject: Number(cohortSubjectId),
                            term: Number(termId),
                            counts_in_official_reports: reportCounting,
                        }
                        : {}),
                };
                savedAssignment = await authoringCommand.submit(operation_id => ({
                    ...payload, operation_id,
                    expected_revision: assignment.authoring_revision,
                }));
            } else {
                const payload: AssignmentCreatePayload = {
                    ...mutablePayload,
                    cohort_subject: Number(cohortSubjectId),
                    term: Number(termId),
                    counts_in_official_reports: reportCounting,
                    created_from_session: resolvedLinkedSessionId,
                    recipient_mode: deliveryMode === 'INDIVIDUAL' && publishNow
                        ? toAssignmentRecipientMode(audienceChoice)
                        : undefined,
                    student_ids: deliveryMode === 'INDIVIDUAL'
                        && publishNow
                        && audienceChoice === 'selected_learners'
                        ? selectedStudentIds
                        : undefined,
                    publish_now: publishNow,
                };
                savedAssignment = await createCommand.submit(operation_id => ({
                    ...payload, operation_id, expected_revision: 0,
                    clientMutationId: `assignment-create:${operation_id}`,
                }));
            }

            onSaved?.(savedAssignment);
            onClose();
        } catch (err) {
            setFormError(resolveAssignmentError(err, {
                action: isEditMode ? 'update' : 'create',
                entityLabel: isLessonPreparationMode ? 'learner task' : 'assignment',
                role: canManageReportPolicySetup ? 'ADMIN' : 'INSTRUCTOR',
            }));
        }
    };

    const submitDisabledReason = useMemo(() => {
        if (saving) return null;
        if (sortedSubjects.length === 0) return 'Select an assigned subject group before creating an assignment.';
        if (reportCounting && Boolean(termId) && policyGuidanceLoading) {
            return 'Loading active policy guidance.';
        }
        if (reportCounting && Boolean(termId) && policyGuidanceError) {
            return policyGuidanceError;
        }
        return null;
    }, [
        policyGuidanceError,
        policyGuidanceLoading,
        reportCounting,
        saving,
        sortedSubjects.length,
        termId,
    ]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditMode
                ? (isLessonPreparationMode ? 'Edit Learner Task' : 'Edit Assignment')
                : isLessonPreparationMode
                    ? 'Prepare Learner Task'
                    : isQuickFollowUpMode
                        ? 'Prepare Quick Follow-up Task'
                        : 'Create Assignment'}
            size="xl"
            closeDisabled={saving}
            bodyRef={modalBodyRef}
            footer={
                <div className="space-y-3">
                    {submitDisabledReason ? (
                        <ActionStateBanner
                            variant="warning"
                            compact
                            message={submitDisabledReason}
                        />
                    ) : null}
                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                        <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                            {isLessonPreparationMode ? 'Not for this lesson' : 'Cancel'}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleSubmit}
                            disabled={saving || Boolean(submitDisabledReason)}
                        >
                            {saving
                                ? (isEditMode ? 'Saving...' : 'Creating...')
                                : isLessonPreparationMode
                                    ? 'Save learner task'
                                    : isQuickFollowUpMode
                                        ? 'Save quick follow-up task'
                                        : (isEditMode ? 'Save Changes' : 'Create Assignment')}
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-6">
                {formError ? (
                    <div
                        ref={errorSummaryRef}
                        tabIndex={-1}
                        role="alert"
                        aria-live="assertive"
                        aria-atomic="true"
                    >
                        <InlineActionError error={formError} onDismiss={() => setFormError(null)} />
                    </div>
                ) : null}
                {authoringCommand.pendingOperation && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
                        An assignment save is pending. Resolve its submitted values before another edit.
                        <Button type="button" onClick={() => {
                            void authoringCommand.resolvePendingOperation()
                                .then((result) => { if (result) onSaved?.(result); })
                                .catch((error) => setFormError(resolveAssignmentError(error, {
                                    action: 'update', entityLabel: 'assignment', role: 'INSTRUCTOR',
                                })));
                        }}>Resolve pending save</Button>
                    </div>
                )}
                {createCommand.pendingOperation && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
                        An assignment creation is pending. Resolve the submitted task before creating another.
                        <Button type="button" onClick={() => {
                            void createCommand.resolvePendingOperation()
                                .then((result) => { if (result) onSaved?.(result); })
                                .catch((error) => setFormError(resolveAssignmentError(error, {
                                    action: 'create', entityLabel: 'assignment', role: 'INSTRUCTOR',
                                })));
                        }}>Resolve pending creation</Button>
                    </div>
                )}

                {sortedSubjects.length === 0 ? (
                    <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                        You do not have an assigned subject group in this cohort.
                    </div>
                ) : null}

                <div className="grid gap-4 md:grid-cols-2">
                    {!(isLessonPreparationMode && (defaultCohortSubjectId || sortedSubjects.length === 1)) ? (
                        <Select
                            label={isLessonPreparationMode ? 'Class subject' : 'Subject Group'}
                            value={cohortSubjectId}
                            onChange={(event) => setCohortSubjectId(event.target.value)}
                            disabled={isEditMode && assignment?.status !== 'DRAFT'}
                            options={[
                                { value: '', label: 'Select subject group' },
                                ...sortedSubjects.map((subject) => ({
                                    value: String(subject.id),
                                    label: subject.current_instructor_name
                                        ? `${subject.subject_name} (${subject.current_instructor_name})`
                                        : subject.subject_name,
                                })),
                            ]}
                        />
                    ) : null}
                    <Input
                        label={isLessonPreparationMode ? 'Learner task title' : 'Title'}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder={isLessonPreparationMode ? 'Learner task title' : 'Assignment title'}
                    />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Select
                        id="assignment-term"
                        ref={termSelectRef}
                        label="Term"
                        value={termId}
                        onChange={(event) => setTermId(event.target.value)}
                        required
                        error={termFieldError}
                        options={[
                            { value: '', label: 'Select term' },
                            ...terms.map((term) => ({
                                value: String(term.id),
                                label: `${term.academic_year_name} · ${term.name}`,
                            })),
                        ]}
                    />
                    <Select
                        label="Task category"
                        value={selectedTaskTypeAllowed ? taskType : 'ASSIGNMENT'}
                        onChange={(event) => setTaskType(event.target.value as AssignmentTaskType)}
                        options={taskTypeOptions.map((option) => ({
                            value: option.value,
                            label: option.label,
                        }))}
                    />
                    <label className="flex items-start gap-3 rounded-lg border border-gray-200 px-4 py-3">
                        <input
                            type="checkbox"
                            checked={reportCounting}
                            onChange={(event) => setReportCounting(assignmentPracticeOnly ? false : event.target.checked)}
                            disabled={assignmentPracticeOnly || policyGuidanceLoading}
                            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                            <span className="block text-sm font-medium text-gray-900">Counts in official reports</span>
                            <span className="block text-sm text-gray-500">Leave unchecked for practice-only tasks.</span>
                        </span>
                    </label>
                </div>

                {selectedSubject && termId && cohortSubjectId ? (
                    <div className={`rounded-lg border px-4 py-3 text-sm ${
                        policyGuidanceError
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : assignmentPracticeOnly
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-green-200 bg-green-50 text-green-800'
                    }`}>
                        {policyGuidanceError ? (
                            <>
                                <p className="font-medium">
                                    {officialAssignmentBlocked
                                        ? 'This policy does not count assignments for official reports.'
                                        : policyGuidanceError}
                                </p>
                                {officialAssignmentBlocked ? (
                                    <p className="mt-1">Create this as practice only, or update the policy.</p>
                                ) : null}
                                {policyGuidance?.possible_next_steps?.length ? (
                                    <ul className="mt-2 list-disc space-y-1 pl-5">
                                        {policyGuidance.possible_next_steps.map((step) => (
                                            <li key={step}>{step}</li>
                                        ))}
                                    </ul>
                                ) : null}
                                {canManageReportPolicySetup && policyGuidanceCode?.startsWith('assignment_report_policy_') ? (
                                    <Link href={policySetupHref} className="mt-3 inline-flex">
                                        <Button type="button" variant="secondary" size="sm">
                                            Open policy setup
                                        </Button>
                                    </Link>
                                ) : null}
                            </>
                        ) : policyGuidance ? (
                            <>
                                <p className="font-medium">
                                    {policyUserMessage
                                        ?? (assignmentPracticeOnly
                                            ? 'Assignments are practice-only under this policy.'
                                            : 'Assignments count in this policy.')}
                                </p>
                                <p className="mt-1">
                                    Policy: {policyGuidance.policy_name ?? 'Active report policy'}
                                </p>
                                <p>
                                    Projects: {policyGuidance.include_projects ? 'counted' : 'not counted'}; Practicals: {policyGuidance.include_practicals ? 'counted' : 'not counted'}
                                </p>
                                {policyGuidance.possible_next_steps?.length ? (
                                    <ul className="mt-2 list-disc space-y-1 pl-5">
                                        {policyGuidance.possible_next_steps.map((step) => (
                                            <li key={step}>{step}</li>
                                        ))}
                                    </ul>
                                ) : null}
                            </>
                        ) : policyGuidanceLoading ? (
                            <p>Loading active policy guidance...</p>
                        ) : null}
                    </div>
                ) : null}

                <Select
                    label={isLessonPreparationMode ? 'Task type' : 'Delivery Mode'}
                    value={deliveryMode}
                    onChange={(event) => setDeliveryMode(event.target.value as AssignmentDeliveryMode)}
                    options={isLessonPreparationMode
                        ? [
                            { value: 'INDIVIDUAL', label: 'Individual learner task' },
                            { value: 'GROUP', label: 'Group activity' },
                        ]
                        : DELIVERY_MODE_OPTIONS}
                />

                <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">
                        {isLessonPreparationMode ? 'What should learners do?' : 'Instructions'}
                    </label>
                    <textarea
                        value={instructions}
                        onChange={(event) => setInstructions(event.target.value)}
                        placeholder={isLessonPreparationMode ? 'Describe the learner task.' : 'Explain what learners should complete.'}
                        rows={5}
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    {!isLessonPreparationMode ? (
                        <Input
                            label="Starts At"
                            type="datetime-local"
                            value={startsAt}
                            onChange={(event) => setStartsAt(event.target.value)}
                        />
                    ) : null}
                    <Input
                        label={isLessonPreparationMode ? 'Due date' : 'Due At'}
                        type="datetime-local"
                        value={dueAt}
                        onChange={(event) => setDueAt(event.target.value)}
                    />
                </div>

                {isFullMode ? (
                    <div className="grid gap-4 md:grid-cols-3">
                        <Select
                            label="Evaluation Type"
                            value={evaluationType}
                            onChange={(event) => setEvaluationType(event.target.value as AssignmentEvaluationType)}
                            options={EVALUATION_OPTIONS}
                        />

                        {evaluationType === 'NUMERIC' ? (
                            <Input
                                label="Total Marks"
                                type="number"
                                min="1"
                                value={totalMarks}
                                onChange={(event) => setTotalMarks(event.target.value)}
                            />
                        ) : null}

                        {evaluationType === 'RUBRIC' ? (
                            <Select
                                label="Rubric Scale"
                                value={rubricScaleId}
                                onChange={(event) => setRubricScaleId(event.target.value)}
                                options={[
                                    { value: '', label: rubricScalesLoading ? 'Loading rubric scales...' : 'Select rubric scale' },
                                    ...rubricScales.map((scale) => ({
                                        value: String(scale.id),
                                        label: scale.name,
                                    })),
                                ]}
                            />
                        ) : null}
                    </div>
                ) : null}

                {selectedSubject ? (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                        This assignment belongs to the <span className="font-medium text-gray-900">{selectedSubject.subject_name}</span>
                        {' '}subject group for this cohort.
                        {resolvedLinkedSessionTitle ? (
                            <>
                                {' '}It is linked to <span className="font-medium text-gray-900">{resolvedLinkedSessionTitle}</span>.
                            </>
                        ) : null}
                    </div>
                ) : null}

                {showSessionScopeNote ? (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                        This assignment can include learners from all active classes linked to the source session.
                        {participatingCohortCount > 1 ? ` (${participatingCohortCount} active classes)` : ''}
                    </div>
                ) : null}

                {deliveryMode === 'GROUP' ? (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                        Group assignments create a shared assignment workspace. Create or generate learner groups after saving the assignment.
                    </div>
                ) : null}

                <div className="space-y-4 rounded-lg border border-gray-200 p-4">
                    <label className="flex items-start gap-3">
                        <input
                            type="checkbox"
                            checked={requiresAttachments}
                            onChange={(event) => {
                                const checked = event.target.checked;
                                setRequiresAttachments(checked);
                                if (checked && attachmentOptionKeys.length === 0) {
                                    setAttachmentOptionKeys(['photos_images']);
                                }
                            }}
                            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div>
                            <div className="text-sm font-medium text-gray-900">
                                Learners need to attach files or evidence
                            </div>
                            <p className="text-sm text-gray-500">
                                Use this for photos, documents, media, portfolios, or practical evidence that should be checked before the assignment is stored.
                            </p>
                        </div>
                    </label>

                    {requiresAttachments ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                            {ATTACHMENT_OPTIONS.map((option) => (
                                <label
                                    key={option.key}
                                    className="flex items-start gap-3 rounded-lg border border-gray-200 px-3 py-2"
                                >
                                    <input
                                        type="checkbox"
                                        checked={attachmentOptionKeys.includes(option.key)}
                                        onChange={() => toggleAttachmentOption(option.key)}
                                        className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <span className="text-sm font-medium text-gray-900">{option.label}</span>
                                </label>
                            ))}
                        </div>
                    ) : null}
                </div>

                {!isEditMode && isFullMode ? (
                    <div className="space-y-4 rounded-lg border border-gray-200 p-4">
                        <div className="space-y-1">
                            <h3 className="text-sm font-semibold text-gray-900">
                                Publishing
                            </h3>
                            <p className="text-sm text-gray-500">
                                {deliveryMode === 'GROUP'
                                    ? 'Create a draft or publish the assignment workspace now. Learner groups are added from the assignment detail page.'
                                    : 'Create a draft or publish now using a learner audience chosen in teacher language.'}
                            </p>
                        </div>

                        <label className="flex items-start gap-3 rounded-lg border border-gray-200 px-4 py-3">
                            <input
                                type="checkbox"
                                checked={publishNow}
                                onChange={(event) => setPublishNow(event.target.checked)}
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <div>
                                <div className="text-sm font-medium text-gray-900">Publish immediately</div>
                                <p className="text-sm text-gray-500">
                                    {deliveryMode === 'GROUP'
                                        ? 'Publish after creation so the group assignment is ready for learner grouping.'
                                        : 'Publish after creation using the learner audience you choose below.'}
                                </p>
                            </div>
                        </label>

                        {deliveryMode === 'INDIVIDUAL' ? (
                            publishNow ? (
                                <div className="space-y-4">
                                    <AssignmentOptionCards
                                        label="Who should receive this assignment?"
                                        value={audienceChoice}
                                        options={audienceOptions}
                                        onChange={setAudienceChoice}
                                    />

                                    {audienceChoice === 'selected_learners' ? (
                                        <div className="space-y-3">
                                            <p className="text-sm text-gray-500">
                                                {hasLinkedLesson
                                                    ? 'Choose learners from the assignment scope. The backend still decides which learners are eligible for this session-linked assignment.'
                                                    : 'Choose learners from this cohort. Only learners in the selected subject group can receive the assignment.'}
                                            </p>

                                            <Input
                                                label="Find Learners"
                                                value={learnerSearch}
                                                onChange={(event) => setLearnerSearch(event.target.value)}
                                                placeholder="Search by learner name or admission number"
                                            />

                                            {learnersQuery.isLoading ? (
                                                <LoadingSpinner fullScreen={false} message="Loading learners..." />
                                            ) : (
                                                <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-gray-200 p-3">
                                                    {filteredLearners.map((learner) => (
                                                        <label
                                                            key={learner.id}
                                                            className="flex items-start gap-3 rounded-lg border border-gray-100 px-3 py-2"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedStudentIds.includes(learner.id)}
                                                                onChange={() => handleToggleStudent(learner.id)}
                                                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                            />
                                                            <div>
                                                                <div className="text-sm font-medium text-gray-900">
                                                                    {learner.full_name}
                                                                </div>
                                                                <div className="text-xs text-gray-500">
                                                                    {learner.admission_number}
                                                                </div>
                                                            </div>
                                                        </label>
                                                    ))}

                                                    {filteredLearners.length === 0 ? (
                                                        <p className="text-sm text-gray-500">No learners match this search.</p>
                                                    ) : null}
                                                </div>
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                                    This assignment will stay as a draft. Choose the learner audience when you publish it.
                                </div>
                            )
                        ) : (
                            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                                Group assignments do not create individual learner recipients.
                            </div>
                        )}
                    </div>
                ) : null}

                {isFullMode ? (
                <div className="space-y-4 rounded-lg border border-gray-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900">Outcomes</h3>
                            <p className="text-sm text-gray-500">
                                Add generic outcome metadata when the assignment should later bridge to evidence.
                            </p>
                        </div>
                        <Button type="button" variant="secondary" size="sm" onClick={addOutcome}>
                            Add Outcome
                        </Button>
                    </div>

                    {ContentSelector && cohortSubjectId ? (
                        <ContentSelector cohortSubjectId={Number(cohortSubjectId)}
                            value={{ source: null, provider: null, referenceId: null, text: '' }}
                            onChange={(selected) => {
                                if (!selected.referenceId || !selected.provider) return;
                                const key = `${selected.provider}:${selected.referenceId}`;
                                setOutcomes(previous => previous.some(outcome => outcome.outcome_key === key) ? previous : [...previous, {
                                    outcome_key: key, outcome_label: selected.text,
                                    plugin: selected.provider!, weight: '1',
                                    curriculum_context: { outcome_reference_id: selected.referenceId },
                                }]);
                            }} />
                    ) : null}
                    {outcomes.length === 0 ? (
                        <p className="text-sm text-gray-500">No outcomes added yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {outcomes.map((outcome, index) => (
                                <div key={`${index}-${outcome.outcome_key}`} className="rounded-lg border border-gray-200 p-3">
                                    <div className="grid gap-3 md:grid-cols-2">
                                        <Input
                                            label="Outcome Key"
                                            value={outcome.outcome_key}
                                            onChange={(event) => updateOutcome(index, 'outcome_key', event.target.value)}
                                            placeholder="e.g. CBC-LO-1"
                                        />
                                        <Input
                                            label="Outcome Label"
                                            value={outcome.outcome_label}
                                            onChange={(event) => updateOutcome(index, 'outcome_label', event.target.value)}
                                            placeholder="Outcome label"
                                        />
                                        <Input
                                            label="Plugin"
                                            value={outcome.plugin}
                                            onChange={(event) => updateOutcome(index, 'plugin', event.target.value)}
                                            placeholder='Use "cbc" when applicable'
                                        />
                                        <Input
                                            label="Weight"
                                            type="number"
                                            min="0"
                                            step="0.1"
                                            value={outcome.weight}
                                            onChange={(event) => updateOutcome(index, 'weight', event.target.value)}
                                        />
                                    </div>
                                    <div className="mt-3 flex justify-end">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => removeOutcome(index)}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                ) : null}

            </div>
        </Modal>
    );
}
