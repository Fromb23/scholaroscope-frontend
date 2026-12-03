'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { assessmentAPI } from '@/app/core/api/assessments';
import { resolveAssessmentError } from '@/app/core/errors';
import { useAssessmentDetail, useAssessmentScores } from '@/app/core/hooks/useAssessments';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { tracksAssessmentParticipation } from '@/app/core/lib/assessmentParticipation';
import { useAuth } from '@/app/context/AuthContext';
import { hasPermission } from '@/app/utils/permissions';
import {
    AssessmentParticipationRecord,
    AssessmentParticipationStatus,
    AssessmentParticipationSummary,
    AssessmentScoreStatus,
    AssessmentStatus,
    calculateScoreStats,
    hasAssessmentScoreDraftField,
    type AssessmentScore,
    type AssessmentScoreDraft,
    getAssessmentScoreDraftValue,
    isLearnerAssessmentDetail,
    sortAssessmentScores,
} from '@/app/core/types/assessment';
import { extractErrorCode, resolveErrorMessage, type ApiError } from '@/app/core/types/errors';
import { useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '@/app/core/lib/queryKeys';
import { createClientMutationId } from '@/app/core/lib/clientMutationId';
import {
    acknowledgeDraft,
    assertExactPendingOperation,
    reconcileDraft,
    setDraftField,
    useClassroomDraft,
    type ClassroomDraftPayload,
} from '@/app/core/drafts/classroomDraft';

function normalizeSearchValue(value: string | number | null | undefined): string {
    return String(value ?? '').trim().toLowerCase();
}

const SCORE_DRAFT_FIELDS = new Set<keyof AssessmentScoreDraft>([
    'score', 'rubric_level', 'status', 'comments', 'status_note',
]);

function scoreBaseValue(score: AssessmentScore, field: keyof AssessmentScoreDraft) {
    if (field === 'comments') return score.comments ?? '';
    if (field === 'status_note') return score.status_note ?? '';
    return score[field];
}

function payloadToScoreDraft(payload: ClassroomDraftPayload): Record<number, AssessmentScoreDraft> {
    return Object.fromEntries(Object.entries(payload.rows).map(([studentId, fields]) => [
        Number(studentId),
        Object.fromEntries(Object.entries(fields).map(([field, change]) => [field, change.local])),
    ]));
}

function validateScoreDraftPayload(payload: ClassroomDraftPayload): boolean {
    const rowsValid = Object.values(payload.rows).every((fields) => Object.entries(fields).every(([field, change]) => {
        if (!SCORE_DRAFT_FIELDS.has(field as keyof AssessmentScoreDraft)) return false;
        if (field === 'score' || field === 'rubric_level') {
            return [change.base, change.local].every((value) => value === null || typeof value === 'number');
        }
        if (field === 'status') {
            return [change.base, change.local].every((value) => (
                value === null || Object.values(AssessmentScoreStatus).includes(value as AssessmentScoreStatus)
            ));
        }
        return [change.base, change.local].every((value) => typeof value === 'string');
    }));
    if (!rowsValid || !payload.pendingOperation) return rowsValid;
    const content = payload.pendingOperation.content as { operation_id?: unknown; expected_revision?: unknown; scores?: unknown };
    return content.operation_id === payload.pendingOperation.operationId
        && content.expected_revision === payload.pendingOperation.expectedRevision
        && Array.isArray(content.scores);
}

export function useAssessmentDetailPage() {
    const queryClient = useQueryClient();
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { activeOperatingContext, capabilities, user, activeOrg, workspaceGeneration } = useAuth();
    const instructorAccess = useInstructorCohortAccess();
    const assessmentId = Number(params.id);
    const focusTarget = searchParams.get('focus');
    const requestedStudentParam = searchParams.get('student');
    const parsedStudentId = requestedStudentParam ? Number(requestedStudentParam) : NaN;
    const focusedStudentId = Number.isInteger(parsedStudentId) && parsedStudentId > 0
        ? parsedStudentId
        : null;
    const isStaffAcademicViewer = Boolean(
        instructorAccess.isTeachingActor || capabilities.can_manage_assessments
    );

    const {
        assessment,
        loading,
        error,
        finalizing,
        reopening,
        deleting,
        refetch,
        applyScoreRevision,
        activateAssessment,
        finalizeAssessment,
        reopenAssessment,
        deleteAssessment,
    } = useAssessmentDetail(assessmentId);

    const { scores, loading: scoresLoading, bulkEntry, refetch: refetchScores } = useAssessmentScores({
        assessment: assessmentId,
        scope: 'all',
        page_size: 1000,
        enabled: isStaffAcademicViewer,
    });

    const draftProtection = useClassroomDraft({
        scope: user?.id && activeOrg?.id && assessmentId
            ? {
                userId: user.id,
                organizationId: activeOrg.id,
                domain: 'assessment-scores',
                recordId: assessmentId,
            }
            : null,
        enabled: Boolean(user?.id && activeOrg?.id && assessmentId && isStaffAcademicViewer),
        workspaceGeneration,
        validate: validateScoreDraftPayload,
    });
    const draft = useMemo(
        () => payloadToScoreDraft(draftProtection.payload),
        [draftProtection.payload]
    );
    const updateProtectedDraft = draftProtection.updatePayload;
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [participationSummary, setParticipationSummary] = useState<AssessmentParticipationSummary | null>(null);
    const [participationRecords, setParticipationRecords] = useState<AssessmentParticipationRecord[]>([]);
    const [participationLoaded, setParticipationLoaded] = useState(false);
    const [participationLoading, setParticipationLoading] = useState(false);
    const [participationSaving, setParticipationSaving] = useState(false);
    const [participationError, setParticipationError] = useState<string | null>(null);
    const [makeupSavingStudentId, setMakeupSavingStudentId] = useState<number | null>(null);
    const seededStudentFilterRef = useRef<string | null>(null);

    const learnerAssessment = assessment && isLearnerAssessmentDetail(assessment)
        ? assessment
        : null;
    const staffAssessment = assessment && !isLearnerAssessmentDetail(assessment)
        ? assessment
        : null;
    const isFinalized = assessment?.status === AssessmentStatus.FINALIZED;
    const isDraft = assessment?.status === AssessmentStatus.DRAFT;
    const isActive = assessment?.status === AssessmentStatus.ACTIVE;
    const isTrackedParticipation = tracksAssessmentParticipation(assessment?.participation_mode);
    const hasAssessmentManagement = activeOperatingContext === 'WORKSPACE_MANAGEMENT'
        && (
            Boolean(capabilities.can_manage_assessments)
            || hasPermission(capabilities, 'assessments.manage')
            || hasPermission(capabilities, 'assessments.review')
        );
    const isAssignedInstructor = Boolean(
        instructorAccess.isTeachingActor
        && assessment
        && instructorAccess.cohortSubjectIds.includes(assessment.cohort_subject)
    );
    const canManageAssessment = hasAssessmentManagement || isAssignedInstructor;
    const canUpdate = staffAssessment?.can_update ?? (Boolean(staffAssessment) && canManageAssessment && !isFinalized);
    const canDelete = staffAssessment?.can_delete ?? (Boolean(staffAssessment) && hasAssessmentManagement);
    const canActivate = staffAssessment?.can_activate ?? (Boolean(staffAssessment) && canManageAssessment && isDraft);
    const canFinalize = staffAssessment?.can_finalize ?? (Boolean(staffAssessment) && canManageAssessment && (isDraft || isActive));
    const canReopen = staffAssessment?.can_reopen ?? false;
    const canScore = staffAssessment?.can_score ?? (Boolean(staffAssessment) && canManageAssessment && !isFinalized);
    const canExportPdf = canManageAssessment;
    const sortedScores = useMemo(() => sortAssessmentScores(scores), [scores]);
    const scoresByStudent = useMemo(
        () => new Map(sortedScores.map((score) => [score.student, score])),
        [sortedScores]
    );
    const participationByStudentId = useMemo(
        () => new Map(participationRecords.map((record) => [record.student, record])),
        [participationRecords]
    );
    const rubricLevelById = useMemo(() => new Map(
        (assessment?.rubric_levels ?? []).map((level) => [level.id, level])
    ), [assessment?.rubric_levels]);
    const filteredScores = useMemo(() => {
        const normalizedQuery = normalizeSearchValue(searchQuery);
        if (!normalizedQuery) {
            return sortedScores;
        }

        return sortedScores.filter((score) => {
            const scoreDraft = draft[score.student];
            const currentScore = getAssessmentScoreDraftValue(scoreDraft, 'score', score.score);
            const currentRubricLevelId = getAssessmentScoreDraftValue(
                scoreDraft,
                'rubric_level',
                score.rubric_level
            );
            const currentComments = getAssessmentScoreDraftValue(
                scoreDraft,
                'comments',
                score.comments ?? ''
            ) ?? '';
            const currentStatus = getAssessmentScoreDraftValue(
                scoreDraft,
                'status',
                score.status
            );
            const currentRubricLevel = currentRubricLevelId != null
                ? rubricLevelById.get(currentRubricLevelId)
                : null;
            const currentRubricCode = currentRubricLevel?.code ?? score.rubric_level_code ?? '';
            const currentRubricLabel = currentRubricLevel?.label ?? score.rubric_level_label ?? '';
            const currentPercentage = (
                currentScore != null
                && assessment?.total_marks
                && assessment.total_marks > 0
            )
                ? ((currentScore / assessment.total_marks) * 100).toFixed(2)
                : '';

            return [
                score.student_admission,
                score.student_name,
                currentScore,
                currentPercentage,
                currentRubricCode,
                currentRubricLabel,
                currentStatus,
                score.status_display,
                currentComments,
            ].some((value) => normalizeSearchValue(value).includes(normalizedQuery));
        });
    }, [assessment?.total_marks, draft, rubricLevelById, searchQuery, sortedScores]);
    const stats = useMemo(() => calculateScoreStats(sortedScores), [sortedScores]);
    const scoreEntryFocusRequest = focusTarget === 'score-entry'
        ? `${assessmentId}:${focusedStudentId ?? 'all'}`
        : null;

    useEffect(() => {
        const rubricIds = new Set((assessment?.rubric_levels ?? []).map((level) => level.id));
        updateProtectedDraft((current) => reconcileDraft(current, {
            rowExists: (studentId) => scoresByStudent.has(studentId),
            fieldIsValid: (_studentId, field, change) => {
                if (!SCORE_DRAFT_FIELDS.has(field as keyof AssessmentScoreDraft)) return false;
                if (field === 'score') return assessment?.evaluation_type === 'NUMERIC';
                if (field === 'rubric_level') {
                    return assessment?.evaluation_type === 'RUBRIC'
                        && (change.local === null || rubricIds.has(change.local as number));
                }
                return true;
            },
            serverValue: (studentId, field) => {
                const score = scoresByStudent.get(studentId);
                return score ? scoreBaseValue(score, field as keyof AssessmentScoreDraft) : undefined;
            },
        }));
    }, [assessment?.evaluation_type, assessment?.rubric_levels, scoresByStudent, updateProtectedDraft]);

    useEffect(() => {
        if (!assessment) {
            setParticipationSummary(null);
            setParticipationRecords([]);
            setParticipationLoaded(false);
            setParticipationError(null);
            return;
        }

        setParticipationSummary(staffAssessment?.participation_summary ?? null);
        if (!tracksAssessmentParticipation(assessment.participation_mode)) {
            setParticipationRecords([]);
            setParticipationLoaded(false);
            setParticipationError(null);
        }
    }, [assessment, staffAssessment]);

    useEffect(() => {
        if (!focusedStudentId || scoresLoading) {
            return;
        }

        const seedKey = `${assessmentId}:${focusedStudentId}`;
        if (seededStudentFilterRef.current === seedKey) {
            return;
        }

        seededStudentFilterRef.current = seedKey;
        const targetScore = sortedScores.find((score) => score.student === focusedStudentId);
        if (!targetScore) {
            return;
        }

        const seededQuery = targetScore.student_admission?.trim() || targetScore.student_name;
        if (!seededQuery) {
            return;
        }

        setSearchQuery((current) => current.trim() || seededQuery);
    }, [assessmentId, focusedStudentId, scoresLoading, sortedScores]);

    const handleScoreChange = (
        studentId: number,
        field: keyof AssessmentScoreDraft,
        value: number | string | null
    ) => {
        setSaveSuccess(null);
        const score = scoresByStudent.get(studentId);
        if (!score || !canScore) return;
        updateProtectedDraft((current) => {
            let next = setDraftField(current, studentId, field, scoreBaseValue(score, field), value);
            const nextDraft = payloadToScoreDraft(next)[studentId] ?? {};

            if (field === 'status') {
                const nextStatus = value as AssessmentScoreStatus | null;
                if (
                    nextStatus != null
                    && nextStatus !== AssessmentScoreStatus.PENDING_REVIEW
                ) {
                    next = setDraftField(next, studentId, 'score', score.score, null);
                    next = setDraftField(next, studentId, 'rubric_level', score.rubric_level, null);
                }
            }

            if (
                (field === 'score' || field === 'rubric_level')
                && value != null
                && hasAssessmentScoreDraftField(nextDraft, 'status')
            ) {
                next = setDraftField(next, studentId, 'status', score.status, score.status);
            }
            return next;
        });
    };

    const loadParticipationRoster = useCallback(async (force = false) => {
        if (!assessmentId || !isTrackedParticipation || !canManageAssessment) {
            return;
        }
        if (!force && participationLoaded) {
            return;
        }

        setParticipationLoading(true);
        setParticipationError(null);
        try {
            const data = await assessmentAPI.getParticipationRoster(assessmentId);
            setParticipationRecords(data.records);
            setParticipationSummary(data.summary);
            setParticipationLoaded(true);
        } catch (error) {
            const appError = resolveAssessmentError(error, {
                action: 'load',
                entityLabel: 'assessment participation roster',
            });
            setParticipationError(appError.message);
        } finally {
            setParticipationLoading(false);
        }
    }, [assessmentId, canManageAssessment, isTrackedParticipation, participationLoaded]);

    useEffect(() => {
        if (
            searchParams.get('section') === 'participation'
            && isTrackedParticipation
            && !participationLoaded
            && !participationLoading
        ) {
            void loadParticipationRoster();
        }
    }, [
        isTrackedParticipation,
        loadParticipationRoster,
        participationLoaded,
        participationLoading,
        searchParams,
    ]);

    const handleSaveParticipation = async (
        records: {
            student_id: number;
            participation_status: AssessmentParticipationStatus;
        }[]
    ) => {
        if (!assessmentId) {
            return;
        }
        setParticipationSaving(true);
        setParticipationError(null);
        try {
            await assessmentAPI.markParticipation(assessmentId, { records });
            await Promise.all([
                loadParticipationRoster(true),
                refetch(),
                refetchScores(),
                queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
            ]);
        } catch (error) {
            setParticipationError(
                resolveErrorMessage(error as ApiError, 'Failed to update assessment participation')
            );
        } finally {
            setParticipationSaving(false);
        }
    };

    const handleMarkMakeupCompleted = async (
        studentId: number,
        completed = true,
    ) => {
        if (!assessmentId) {
            return;
        }
        setMakeupSavingStudentId(studentId);
        setParticipationError(null);
        try {
            await assessmentAPI.markMakeupCompleted(assessmentId, {
                student_id: studentId,
                completed,
                makeup_note: completed ? 'Completed during supervised makeup.' : '',
            });
            await Promise.all([
                loadParticipationRoster(true),
                refetch(),
                refetchScores(),
                queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
            ]);
        } catch (error) {
            setParticipationError(
                resolveErrorMessage(error as ApiError, 'Failed to update makeup completion')
            );
        } finally {
            setMakeupSavingStudentId(null);
        }
    };

    const handleSaveScores = async () => {
        const existingPending = draftProtection.payload.pendingOperation;
        if (!assessment || (!existingPending && !canScore)) {
            setSaveError('You do not have permission to save scores for this assessment.');
            return;
        }
        if (!existingPending && draftProtection.hasConflicts) {
            setSaveError('Resolve changed, removed, or ineligible learner rows before saving scores.');
            return;
        }

        setSaving(true);
        setSaveError(null);
        setSaveSuccess(null);
        const capturedAuthority = draftProtection.captureAuthority();
        const submitted = existingPending?.submittedDraft ?? draftProtection.snapshot();
        const submittedDraft = payloadToScoreDraft(submitted.payload);
        try {
            if (existingPending) {
                const content = existingPending.content as import('@/app/core/types/assessment').BulkScoreData;
                const protectedSnapshot = draftProtection.snapshot();
                assertExactPendingOperation(protectedSnapshot, existingPending.operationId, content);
                await draftProtection.persistSnapshot(protectedSnapshot);
                await bulkEntry(content);
                draftProtection.assertCurrentAuthority(capturedAuthority);
                updateProtectedDraft((current) => {
                    const acknowledged = acknowledgeDraft(current, submitted.payload);
                    if (acknowledged.pendingOperation?.operationId !== existingPending.operationId) return acknowledged;
                    const next = { ...acknowledged };
                    delete next.pendingOperation;
                    return next;
                });
                await Promise.allSettled([refetch(), refetchScores()]);
                setSaveSuccess('The earlier score save was resolved. Newer edits remain protected.');
                return;
            }
            const nonGradedStatuses = new Set<AssessmentScoreStatus>([
                AssessmentScoreStatus.ABSENT,
                AssessmentScoreStatus.EXCUSED,
                AssessmentScoreStatus.NOT_ASSIGNED,
                AssessmentScoreStatus.NOT_ADMITTED_YET,
                AssessmentScoreStatus.LATE_ENROLLED,
            ]);
            const editedRows = sortedScores.flatMap((score: AssessmentScore) => {
                const scoreDraft = submittedDraft[score.student];
                if (!scoreDraft) {
                    return [];
                }

                const scoreWasEdited = hasAssessmentScoreDraftField(scoreDraft, 'score');
                const rubricWasEdited = hasAssessmentScoreDraftField(scoreDraft, 'rubric_level');
                const statusWasEdited = hasAssessmentScoreDraftField(scoreDraft, 'status');
                const commentsWasEdited = hasAssessmentScoreDraftField(scoreDraft, 'comments');
                const statusNoteWasEdited = hasAssessmentScoreDraftField(scoreDraft, 'status_note');
                if (
                    !scoreWasEdited
                    && !rubricWasEdited
                    && !statusWasEdited
                    && !commentsWasEdited
                    && !statusNoteWasEdited
                ) {
                    return [];
                }

                const resolvedStatus = getAssessmentScoreDraftValue(
                    scoreDraft,
                    'status',
                    score.status
                );
                const resolvedScore = getAssessmentScoreDraftValue(
                    scoreDraft,
                    'score',
                    score.score
                );
                const resolvedRubricLevel = getAssessmentScoreDraftValue(
                    scoreDraft,
                    'rubric_level',
                    score.rubric_level
                );

                const hasGradeForValidation = assessment.evaluation_type === 'NUMERIC'
                    ? (scoreWasEdited ? resolvedScore : score.score) != null
                    : (rubricWasEdited ? resolvedRubricLevel : score.rubric_level) != null;
                if (statusWasEdited && resolvedStatus === AssessmentScoreStatus.GRADED && !hasGradeForValidation) {
                    throw new Error(`Learner ${score.student_admission || score.student_name} needs a score or rubric level for GRADED status.`);
                }

                const row: {
                    student_id: number;
                    score?: number | null;
                    rubric_level_id?: number | null;
                    status?: AssessmentScoreStatus;
                    comments?: string;
                    status_note?: string;
                } = {
                    student_id: score.student,
                };

                if (assessment.evaluation_type === 'NUMERIC') {
                    if (scoreWasEdited) {
                        row.score = resolvedScore ?? null;
                    } else if (statusWasEdited && resolvedStatus && nonGradedStatuses.has(resolvedStatus)) {
                        row.score = null;
                    }
                } else if (assessment.evaluation_type === 'RUBRIC') {
                    if (rubricWasEdited) {
                        row.rubric_level_id = resolvedRubricLevel ?? null;
                    } else if (statusWasEdited && resolvedStatus && nonGradedStatuses.has(resolvedStatus)) {
                        row.rubric_level_id = null;
                    }
                }

                if (statusWasEdited && resolvedStatus != null) {
                    row.status = resolvedStatus;
                }
                if (commentsWasEdited) {
                    const resolvedComments = getAssessmentScoreDraftValue(
                        scoreDraft,
                        'comments',
                        score.comments ?? ''
                    );
                    row.comments = resolvedComments ?? '';
                }
                if (statusNoteWasEdited) {
                    const resolvedStatusNote = getAssessmentScoreDraftValue(
                        scoreDraft,
                        'status_note',
                        score.status_note ?? ''
                    );
                    row.status_note = resolvedStatusNote ?? '';
                }

                return [row];
            });

            if (editedRows.length === 0) {
                return;
            }

            const content: import('@/app/core/types/assessment').BulkScoreData & {
                operation_id: string;
                expected_revision: number;
            } = {
                assessment: assessmentId,
                operation_id: createClientMutationId('assessment-score-register'),
                expected_revision: staffAssessment?.score_revision ?? 0,
                scores: editedRows,
            };
            updateProtectedDraft((current) => ({
                ...current,
                pendingOperation: {
                    operationId: content.operation_id,
                    expectedRevision: content.expected_revision,
                    content,
                    submittedDraft: submitted,
                    createdAt: new Date().toISOString(),
                },
            }));
            const protectedSnapshot = draftProtection.snapshot();
            assertExactPendingOperation(protectedSnapshot, content.operation_id, content);
            await draftProtection.persistSnapshot(protectedSnapshot);
            const accepted = await bulkEntry(content);
            draftProtection.assertCurrentAuthority(capturedAuthority);
            updateProtectedDraft((current) => {
                const acknowledged = acknowledgeDraft(current, submitted.payload);
                const next = { ...acknowledged };
                if (next.pendingOperation?.operationId === content.operation_id) delete next.pendingOperation;
                return next;
            });
            applyScoreRevision(accepted.score_revision ?? accepted.mutation?.accepted_revision);
            setSaveSuccess('Saved to school records.');
        } catch (error) {
            const apiError = error as ApiError;
            const status = apiError.response?.status;
            const definitive = typeof status === 'number'
                && status >= 400 && status < 500 && ![408, 425, 429].includes(status);
            const pending = draftProtection.snapshot().payload.pendingOperation;
            if (definitive && pending) {
                updateProtectedDraft((current) => {
                    if (current.pendingOperation?.operationId !== pending.operationId) return current;
                    const next = { ...current };
                    delete next.pendingOperation;
                    return next;
                });
                if (extractErrorCode(apiError) === 'assessment_score_revision_conflict') {
                    await Promise.allSettled([refetch(), refetchScores()]);
                }
            }
            setSaveError(resolveErrorMessage(error as ApiError, 'Failed to save scores'));
        } finally {
            setSaving(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (!assessmentId || !canExportPdf) {
            setExportError('Could not export the assessment PDF.');
            return;
        }

        setDownloadingPdf(true);
        setExportError(null);
        try {
            await assessmentAPI.exportPdf(assessmentId);
        } catch {
            setExportError('Could not export the assessment PDF.');
        } finally {
            setDownloadingPdf(false);
        }
    };

    const handleDelete = async () => {
        if (!canDelete) {
            setDeleteError('You do not have permission to delete this assessment.');
            return;
        }
        setDeleteError(null);
        try {
            await deleteAssessment();
            router.push('/assessments');
        } catch (error) {
            setDeleteError(resolveErrorMessage(error, 'Failed to delete'));
        }
    };

    const handleActivate = async () => {
        if (!canActivate) {
            setSaveError('You do not have permission to activate this assessment.');
            return;
        }
        try {
            await activateAssessment();
        } catch (error) {
            setSaveError(resolveErrorMessage(error, 'Failed to activate'));
        }
    };

    const handleFinalize = async () => {
        if (!canFinalize) {
            setSaveError('You do not have permission to finalize this assessment.');
            return;
        }
        try {
            if (
                isTrackedParticipation
                && (participationSummary?.pending_makeup_count ?? 0) > 0
            ) {
                const confirmFinalize = window.confirm(
                    `${participationSummary?.pending_makeup_count ?? 0} learners missed this assessment and have not completed makeup. Finalize them as absent?`
                );
                if (!confirmFinalize) {
                    return;
                }
                await finalizeAssessment({ finalize_unresolved_absent: true });
            } else {
                await finalizeAssessment();
            }
        } catch (error) {
            setSaveError(resolveErrorMessage(error, 'Failed to finalize'));
        }
    };

    const handleReopenAssessment = async () => {
        if (!canReopen) {
            setSaveError('You do not have permission to reopen this assessment.');
            return;
        }

        try {
            await reopenAssessment();
            await Promise.all([
                refetchScores(),
                isTrackedParticipation ? loadParticipationRoster(true) : Promise.resolve(),
            ]);
        } catch (error) {
            setSaveError(resolveErrorMessage(error as ApiError, 'Failed to reopen assessment'));
            throw error;
        }
    };

    return {
        assessmentId,
        assessment,
        learnerScore: learnerAssessment?.own_score ?? null,
        learnerParticipation: learnerAssessment?.own_participation ?? null,
        isLearnerAssessment: Boolean(learnerAssessment),
        isStaffAcademicViewer,
        loading,
        error,
        finalizing,
        reopening,
        deleting,
        scores: filteredScores,
        scoresLoading,
        participationSummary,
        participationRecords,
        participationByStudentId,
        participationLoaded,
        participationLoading,
        participationSaving,
        participationError,
        makeupSavingStudentId,
        draft,
        draftProtection: {
            state: draftProtection.storageState,
            message: draftProtection.storageMessage,
            hasChanges: draftProtection.hasChanges,
            hasConflicts: draftProtection.hasConflicts,
            hasPendingOperation: Boolean(draftProtection.payload.pendingOperation),
            discard: draftProtection.discard,
            keepLocal: draftProtection.keepLocal,
            resolvePendingOperation: handleSaveScores,
        },
        saving,
        saveError,
        saveSuccess,
        deleteError,
        exportError,
        searchQuery,
        downloadingPdf,
        focusTarget,
        scoreEntryFocusRequest,
        focusedStudentId,
        visibleLearnerCount: filteredScores.length,
        totalLearnerCount: sortedScores.length,
        stats,
        isFinalized,
        isDraft,
        isActive,
        canUpdate,
        canDelete,
        canActivate,
        canFinalize,
        canReopen,
        canScore,
        canExportPdf,
        setSaveError,
        setSaveSuccess,
        setDeleteError,
        setExportError,
        setSearchQuery,
        loadParticipationRoster,
        handleSaveParticipation,
        handleMarkMakeupCompleted,
        handleScoreChange,
        handleSaveScores,
        handleDownloadPdf,
        handleDelete,
        handleActivate,
        handleFinalize,
        handleReopenAssessment,
        isTrackedParticipation,
    };
}
