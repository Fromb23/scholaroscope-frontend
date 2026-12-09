import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    assignmentGroupAPI,
    assignmentGroupEvaluationAPI,
    assignmentEvaluationAPI,
    assignmentRecipientAPI,
    assignmentsAPI,
    assignmentSubmissionAPI,
} from '@/app/core/api/assignments';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import { sessionAPI } from '@/app/core/api/sessions';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { useAuth } from '@/app/context/AuthContext';
import {
    acknowledgeDraft,
    assertExactPendingOperation,
    useClassroomDraft,
} from '@/app/core/drafts/classroomDraft';
import { assignmentKeys, dashboardKeys } from '@/app/core/lib/queryKeys';
import { createClientMutationId, getStableClientMutationId } from '@/app/core/lib/clientMutationId';
import { withOperationalScope } from '@/app/core/lib/academicScope';
import { emitLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { emitSessionDataChanged } from '@/app/core/lib/sessionEvents';
import type { PaginatedResponse } from '@/app/core/types/api';
import type {
    Assignment,
    AssignmentAudienceCommand,
    AssignmentAutoGenerateGroupsPayload,
    AssignmentAutoGenerateGroupsResponse,
    AssignmentBulkReviewPayload,
    AssignmentBulkReviewResponse,
    AssignmentCreatePayload,
    AssignmentDeleteRecordPayload,
    AssignmentDeleteRecordResponse,
    AssignmentEligibleLearnersParams,
    AssignmentEligibleLearnersResponse,
    AssignmentEvidenceBridgeResponse,
    AssignmentEvaluation,
    AssignmentEvaluationCreatePayload,
    AssignmentEvaluationFilters,
    AssignmentEvaluationUpdatePayload,
    AssignmentFilters,
    AssignmentGroup,
    AssignmentGroupCopyFromPayload,
    AssignmentGroupCopyFromResponse,
    AssignmentGroupCreatePayload,
    AssignmentGroupCreateResponse,
    AssignmentGroupBulkMemberCreatePayload,
    AssignmentGroupBulkMemberCreateResponse,
    AssignmentGroupEvidenceBridgeResponse,
    AssignmentGroupEvaluation,
    AssignmentGroupEvaluationCreatePayload,
    AssignmentGroupEvaluationFilters,
    AssignmentGroupEvaluationUpdatePayload,
    AssignmentGroupReuseSource,
    AssignmentGroupMemberCreatePayload,
    AssignmentGroupMemberMovePayload,
    AssignmentGroupMemberParticipationPayload,
    AssignmentGroupSubmission,
    AssignmentGroupSubmissionCreatePayload,
    AssignmentGroupWorkReviewPayload,
    AssignmentGroupWorkReviewResult,
    AssignmentGroupUpdatePayload,
    AssignmentLifecycleState,
    AssignmentPublishPayload,
    AssignmentPublishResponse,
    AssignmentRestoreEvidenceResponse,
    IssuePreparedAssignmentPayload,
    IssuePreparedAssignmentResponse,
    PrepareAssignmentFromLessonPlanPayload,
    PrepareAssignmentFromLessonPlanResponse,
    PreparedAssignmentsForLessonPlanResponse,
    AssignmentRecipient,
    AssignmentRecipientCreatePayload,
    AssignmentRecipientSelectionPayload,
    AssignmentSubmission,
    AssignmentSubmissionCreatePayload,
    AssignmentTeachingTodayItem,
    AssignmentUpdatePayload,
} from '@/app/core/types/assignments';
import { resolveErrorMessage } from '@/app/core/types/errors';
import type { ApiError } from '@/app/core/types/errors';

interface UseAssignmentsOptions {
    enabled?: boolean;
}

type AssignmentOrigin = Pick<Assignment, 'lesson_plan' | 'created_from_session'>;

type DeleteAssignmentVariables = number | {
    assignmentId: number;
    lessonPlanId?: number | null;
    createdFromSessionId?: number | null;
};

function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
    return Array.isArray(data) ? data : data.results ?? [];
}

function unwrapCount<T>(data: T[] | PaginatedResponse<T>): number {
    return Array.isArray(data) ? data.length : data.count ?? data.results.length;
}

function compactFilters(filters: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
}

function toIdSet(idsKey: string): Set<number> {
    if (!idsKey) return new Set<number>();

    return new Set(
        idsKey
            .split(',')
            .map((value) => Number(value))
            .filter((value) => Number.isFinite(value))
    );
}

function ensureInstructorCohortSubjectAccess(
    isTeachingActor: boolean,
    allowedCohortSubjectIds: Set<number>,
    cohortSubjectId: number | null | undefined
) {
    if (!isTeachingActor) return;

    if (typeof cohortSubjectId !== 'number' || !allowedCohortSubjectIds.has(cohortSubjectId)) {
        throw new Error(
            'You can only manage assignments for cohort subjects directly assigned to your teaching load.'
        );
    }
}

function isValidId(value: number | null | undefined): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function emitAssignmentOriginChanged(origin?: AssignmentOrigin | null) {
    if (!origin) {
        return;
    }

    if (isValidId(origin.lesson_plan)) {
        emitLessonPlanDataChanged();
    }

    if (isValidId(origin.lesson_plan) || isValidId(origin.created_from_session)) {
        emitSessionDataChanged();
    }
}

function normalizeDeleteAssignmentVariables(variables: DeleteAssignmentVariables): {
    assignmentId: number;
    lessonPlanId: number | null;
    createdFromSessionId: number | null;
} {
    if (typeof variables === 'number') {
        return {
            assignmentId: variables,
            lessonPlanId: null,
            createdFromSessionId: null,
        };
    }

    return {
        assignmentId: variables.assignmentId,
        lessonPlanId: variables.lessonPlanId ?? null,
        createdFromSessionId: variables.createdFromSessionId ?? null,
    };
}

async function invalidateAssignmentDependencies(
    queryClient: ReturnType<typeof useQueryClient>,
    assignmentId?: number | null,
    lessonPlanId?: number | null
) {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
        queryClient.invalidateQueries({ queryKey: assignmentKeys.all }),
        queryClient.invalidateQueries({ queryKey: assignmentKeys.teachingToday() }),
        isValidId(lessonPlanId)
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.preparedForLessonPlan(lessonPlanId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.detail(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.lifecycleState(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.eligibleLearnersPrefix(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.recipients(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.submissions(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.evaluationsPrefix(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groups(assignmentId) })
            : Promise.resolve(),
        assignmentId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groupEvaluationsPrefix(assignmentId) })
            : Promise.resolve(),
    ]);
}

async function invalidateAssignmentGroupDependencies(
    queryClient: ReturnType<typeof useQueryClient>,
    assignmentId?: number | null,
    groupId?: number | null,
    evaluationId?: number | null,
) {
    await Promise.all([
        invalidateAssignmentDependencies(queryClient, assignmentId),
        groupId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groupDetail(groupId) })
            : Promise.resolve(),
        groupId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groupSubmissions(groupId) })
            : Promise.resolve(),
        groupId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groupWorkReview(groupId) })
            : Promise.resolve(),
        evaluationId
            ? queryClient.invalidateQueries({ queryKey: assignmentKeys.groupEvaluationDetail(evaluationId) })
            : Promise.resolve(),
    ]);
}

export function useAssignmentTeachingToday(options?: UseAssignmentsOptions) {
    const enabled = options?.enabled ?? true;

    const query = useQuery<AssignmentTeachingTodayItem[], Error>({
        queryKey: assignmentKeys.teachingToday(),
        queryFn: async () => {
            try {
                const response = await assignmentsAPI.getTeachingToday();
                return response.items ?? [];
            } catch (err) {
                const message = resolveErrorMessage(err as ApiError, 'Failed to load assignment workflow items.');
                throw Object.assign(new Error(message), { cause: err });
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        items: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignments(filters?: AssignmentFilters, options?: UseAssignmentsOptions) {
    const enabled = options?.enabled ?? true;
    const normalizedFilters = useMemo(() => withOperationalScope(compactFilters({
        scope: filters?.scope,
        term: filters?.term,
        cohort: filters?.cohort,
        subject: filters?.subject,
        cohort_subject: filters?.cohort_subject,
        instructor: filters?.instructor,
        status: filters?.status,
        delivery_mode: filters?.delivery_mode,
        evaluation_type: filters?.evaluation_type,
        starts_at_after: filters?.starts_at_after,
        starts_at_before: filters?.starts_at_before,
        due_at_after: filters?.due_at_after,
        due_at_before: filters?.due_at_before,
        search: filters?.search,
        ordering: filters?.ordering,
        page: filters?.page,
        page_size: filters?.page_size,
        authority_mode: filters?.authority_mode,
    })), [
        filters?.scope,
        filters?.term,
        filters?.cohort,
        filters?.due_at_after,
        filters?.due_at_before,
        filters?.delivery_mode,
        filters?.evaluation_type,
        filters?.instructor,
        filters?.ordering,
        filters?.page,
        filters?.page_size,
        filters?.authority_mode,
        filters?.search,
        filters?.starts_at_after,
        filters?.starts_at_before,
        filters?.status,
        filters?.subject,
        filters?.cohort_subject,
    ]);
    const query = useQuery<{ assignments: Assignment[]; totalCount: number }, Error>({
        queryKey: assignmentKeys.list(normalizedFilters),
        queryFn: async () => {
            try {
                const response = await assignmentsAPI.list(normalizedFilters as AssignmentFilters);
                const items = unwrapList(response);

                return {
                    assignments: items,
                    totalCount: unwrapCount(response),
                };
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignments.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        assignments: query.data?.assignments ?? [],
        totalCount: query.data?.totalCount ?? 0,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentDetail(assignmentId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<Assignment, Error>({
        queryKey: assignmentKeys.detail(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.getById(assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        assignment: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentLifecycleState(
    assignmentId: number | null,
    options?: UseAssignmentsOptions
) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<AssignmentLifecycleState, Error>({
        queryKey: assignmentKeys.lifecycleState(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.getLifecycleState(assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment workflow.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        lifecycleState: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function usePreparedAssignmentsForLessonPlan(
    lessonPlanId: number | null,
    options?: UseAssignmentsOptions,
) {
    const enabled = (options?.enabled ?? true) && typeof lessonPlanId === 'number' && lessonPlanId > 0;

    const query = useQuery<PreparedAssignmentsForLessonPlanResponse, Error>({
        queryKey: assignmentKeys.preparedForLessonPlan(lessonPlanId),
        queryFn: async () => {
            if (!lessonPlanId) {
                throw new Error('Lesson plan id is required.');
            }

            try {
                return await lessonPlanAPI.getPreparedAssignments(lessonPlanId);
            } catch (err) {
                throw new Error(
                    resolveErrorMessage(err as ApiError, 'Failed to load learner task status.')
                );
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        assignments: query.data?.assignments ?? [],
        draft: query.data?.draft ?? null,
        issued: query.data?.issued ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroups(assignmentId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<AssignmentGroup[], Error>({
        queryKey: assignmentKeys.groups(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                const response = await assignmentsAPI.listAssignmentGroups(assignmentId);
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment groups.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        groups: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentEligibleLearners(
    assignmentId: number,
    options?: AssignmentEligibleLearnersParams
) {
    const enabled = Number.isFinite(assignmentId) && assignmentId > 0;
    const source = options?.source;
    const excludeGrouped = options?.exclude_grouped;

    return useQuery<AssignmentEligibleLearnersResponse, Error>({
        queryKey: assignmentKeys.eligibleLearners(assignmentId, source, excludeGrouped),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.getEligibleLearners(
                    assignmentId,
                    {
                        ...(source ? { source } : {}),
                        ...(typeof excludeGrouped === 'boolean'
                            ? { exclude_grouped: excludeGrouped }
                            : {}),
                    }
                );
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load eligible learners.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });
}

export function useAssignmentGroupDetail(groupId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof groupId === 'number' && groupId > 0;

    const query = useQuery<AssignmentGroup, Error>({
        queryKey: assignmentKeys.groupDetail(groupId),
        queryFn: async () => {
            if (!groupId) {
                throw new Error('Assignment group id is required.');
            }

            try {
                return await assignmentGroupAPI.getById(groupId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment group.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        group: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroupReuseSources(
    assignmentId: number | null,
    options?: UseAssignmentsOptions
) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<AssignmentGroupReuseSource[], Error>({
        queryKey: assignmentKeys.groupReuseSources(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                const response = await assignmentsAPI.listGroupReuseSources(assignmentId);
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load reusable group sets.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        sources: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentRecipients(assignmentId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<AssignmentRecipient[], Error>({
        queryKey: assignmentKeys.recipients(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                const response = await assignmentsAPI.listRecipients(assignmentId);
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment recipients.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        recipients: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentSubmissions(assignmentId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof assignmentId === 'number' && assignmentId > 0;

    const query = useQuery<AssignmentSubmission[], Error>({
        queryKey: assignmentKeys.submissions(assignmentId),
        queryFn: async () => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                const response = await assignmentsAPI.listSubmissions(assignmentId);
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment submissions.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        submissions: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroupSubmissions(groupId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && typeof groupId === 'number' && groupId > 0;

    const query = useQuery<AssignmentGroupSubmission[], Error>({
        queryKey: assignmentKeys.groupSubmissions(groupId),
        queryFn: async () => {
            if (!groupId) {
                throw new Error('Assignment group id is required.');
            }

            try {
                const response = await assignmentGroupAPI.listSubmissions(groupId);
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load group submissions.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        submissions: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroupWorkReview(groupId: number | null, options?: UseAssignmentsOptions) {
    const enabled = (options?.enabled ?? true) && isValidId(groupId);
    const query = useQuery<AssignmentGroupWorkReviewResult, Error>({
        queryKey: assignmentKeys.groupWorkReview(groupId),
        queryFn: async () => {
            if (!groupId) throw new Error('Assignment group id is required.');
            return assignmentGroupAPI.getWorkReview(groupId);
        },
        enabled,
        staleTime: 15_000,
    });
    return {
        review: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useSaveAssignmentGroupWorkReview(
    assignmentId: number | null,
    groupId: number | null,
    markingRevision: number | null,
) {
    const queryClient = useQueryClient();
    const { user, activeOrg, workspaceGeneration } = useAuth();
    const protection = useClassroomDraft({
        scope: user?.id && activeOrg?.id && assignmentId && groupId
            ? { userId: user.id, organizationId: activeOrg.id, domain: 'assignment-group-marking', recordId: groupId }
            : null,
        enabled: Boolean(user?.id && activeOrg?.id && assignmentId && groupId),
        workspaceGeneration,
        validate: (payload) => {
            const pending = payload.pendingOperation;
            if (!pending) return true;
            const content = pending.content as {
                assignmentId?: unknown;
                groupId?: unknown;
                data?: AssignmentGroupWorkReviewPayload;
            };
            return content.assignmentId === assignmentId
                && content.groupId === groupId
                && content.data?.operation_id === pending.operationId
                && content.data?.expected_revision === pending.expectedRevision;
        },
    });
    const mutation = useMutation({
        mutationFn: async ({ groupId, data }: { groupId: number; data: AssignmentGroupWorkReviewPayload }) => {
            const capturedAuthority = protection.captureAuthority();
            const existing = protection.payload.pendingOperation;
            const submitted = existing?.submittedDraft ?? protection.snapshot();
            const stored = existing?.content as {
                assignmentId: number;
                groupId: number;
                data: AssignmentGroupWorkReviewPayload;
            } | undefined;
            const exact = stored ?? {
                assignmentId: assignmentId!,
                groupId,
                data: {
                    ...data,
                    operation_id: createClientMutationId('assignment-group-work-review'),
                    expected_revision: markingRevision ?? 0,
                },
            };
            if (!existing) {
                protection.updatePayload((current) => ({
                    ...current,
                    pendingOperation: {
                        operationId: exact.data.operation_id!,
                        expectedRevision: exact.data.expected_revision!,
                        content: exact,
                        submittedDraft: submitted,
                        createdAt: new Date().toISOString(),
                    },
                }));
            }
            try {
                const protectedSnapshot = protection.snapshot();
                assertExactPendingOperation(protectedSnapshot, exact.data.operation_id!, exact);
                await protection.persistSnapshot(protectedSnapshot);
                const result = await assignmentGroupAPI.saveWorkReview(exact.groupId, exact.data);
                protection.assertCurrentAuthority(capturedAuthority);
                protection.updatePayload((current) => {
                    const acknowledged = acknowledgeDraft(current, submitted.payload);
                    if (acknowledged.pendingOperation?.operationId !== exact.data.operation_id) return acknowledged;
                    const next = { ...acknowledged };
                    delete next.pendingOperation;
                    return next;
                });
                return result;
            } catch (error) {
                const apiError = error as ApiError;
                const responseStatus = apiError.response?.status;
                const definitive = typeof responseStatus === 'number'
                    && responseStatus >= 400 && responseStatus < 500
                    && ![408, 425, 429].includes(responseStatus);
                if (definitive) {
                    protection.updatePayload((current) => {
                        if (current.pendingOperation?.operationId !== exact.data.operation_id) return current;
                        const next = { ...current };
                        delete next.pendingOperation;
                        return next;
                    });
                }
                throw error;
            }
        },
        onSuccess: async (result, variables) => {
            if (result.mutation?.response_is_current !== false) {
                queryClient.setQueryData(assignmentKeys.groupWorkReview(variables.groupId), result);
            }
            await invalidateAssignmentGroupDependencies(
                queryClient,
                result.group.assignment,
                variables.groupId,
                result.evaluation?.id,
            );
        },
    });
    const pending = protection.payload.pendingOperation?.content as {
        assignmentId: number;
        groupId: number;
        data: AssignmentGroupWorkReviewPayload;
    } | undefined;
    return {
        ...mutation,
        hasPendingOperation: Boolean(pending),
        resolvePendingOperation: async () => pending ? mutation.mutateAsync(pending) : null,
    };
}

export function useAssignmentEvaluations(
    filters?: AssignmentEvaluationFilters,
    options?: UseAssignmentsOptions
) {
    const enabled = options?.enabled ?? true;
    const normalizedFilters = useMemo(() => compactFilters({
        assignment: filters?.assignment,
        student: filters?.student,
        submission: filters?.submission,
        evaluation_type: filters?.evaluation_type,
        evidence_created: filters?.evidence_created,
        page: filters?.page,
        page_size: filters?.page_size,
    }), [
        filters?.assignment,
        filters?.evidence_created,
        filters?.evaluation_type,
        filters?.page,
        filters?.page_size,
        filters?.student,
        filters?.submission,
    ]);

    const query = useQuery<AssignmentEvaluation[], Error>({
        queryKey: assignmentKeys.evaluations(
            typeof filters?.assignment === 'number' ? filters.assignment : null,
            normalizedFilters
        ),
        queryFn: async () => {
            try {
                const response = await assignmentEvaluationAPI.list(
                    normalizedFilters as AssignmentEvaluationFilters
                );
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment evaluations.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        evaluations: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroupEvaluations(
    filters?: AssignmentGroupEvaluationFilters,
    options?: UseAssignmentsOptions
) {
    const enabled = options?.enabled ?? true;
    const normalizedFilters = useMemo(() => compactFilters({
        assignment: filters?.assignment,
        group: filters?.group,
        group_submission: filters?.group_submission,
        evaluation_type: filters?.evaluation_type,
        projection_mode: filters?.projection_mode,
        page: filters?.page,
        page_size: filters?.page_size,
    }), [
        filters?.assignment,
        filters?.evaluation_type,
        filters?.group,
        filters?.group_submission,
        filters?.page,
        filters?.page_size,
        filters?.projection_mode,
    ]);

    const query = useQuery<AssignmentGroupEvaluation[], Error>({
        queryKey: assignmentKeys.groupEvaluations(
            typeof filters?.assignment === 'number' ? filters.assignment : null,
            normalizedFilters
        ),
        queryFn: async () => {
            try {
                const response = await assignmentGroupEvaluationAPI.list(
                    normalizedFilters as AssignmentGroupEvaluationFilters
                );
                return unwrapList(response);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load group evaluations.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        evaluations: query.data ?? [],
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentEvaluationDetail(
    evaluationId: number | null,
    options?: UseAssignmentsOptions
) {
    const enabled = (options?.enabled ?? true) && typeof evaluationId === 'number' && evaluationId > 0;

    const query = useQuery<AssignmentEvaluation, Error>({
        queryKey: assignmentKeys.evaluationDetail(evaluationId),
        queryFn: async () => {
            if (!evaluationId) {
                throw new Error('Evaluation id is required.');
            }

            try {
                return await assignmentEvaluationAPI.getById(evaluationId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load assignment evaluation.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        evaluation: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useAssignmentGroupEvaluationDetail(
    evaluationId: number | null,
    options?: UseAssignmentsOptions
) {
    const enabled = (options?.enabled ?? true) && typeof evaluationId === 'number' && evaluationId > 0;

    const query = useQuery<AssignmentGroupEvaluation, Error>({
        queryKey: assignmentKeys.groupEvaluationDetail(evaluationId),
        queryFn: async () => {
            if (!evaluationId) {
                throw new Error('Group evaluation id is required.');
            }

            try {
                return await assignmentGroupEvaluationAPI.getById(evaluationId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to load group evaluation.'));
            }
        },
        enabled,
        staleTime: 30_000,
    });

    return {
        evaluation: query.data ?? null,
        loading: query.isLoading,
        error: query.error?.message ?? null,
        refetch: query.refetch,
    };
}

export function useCreateAssignment() {
    const queryClient = useQueryClient();
    const instructorAccess = useInstructorCohortAccess();
    const allowedCohortSubjectIds = useMemo(
        () => toIdSet(instructorAccess.cohortSubjectIdsKey),
        [instructorAccess.cohortSubjectIdsKey]
    );

    return useMutation({
        mutationFn: async (data: AssignmentCreatePayload) => {
            ensureInstructorCohortSubjectAccess(
                instructorAccess.isTeachingActor,
                allowedCohortSubjectIds,
                data.cohort_subject
            );

            try {
                return await assignmentsAPI.create(data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to create assignment.'));
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function usePrepareAssignmentFromLessonPlan() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            lessonPlanId,
            data,
        }: {
            lessonPlanId: number;
            data: PrepareAssignmentFromLessonPlanPayload;
        }): Promise<PrepareAssignmentFromLessonPlanResponse> => {
            try {
                return await lessonPlanAPI.prepareAssignment(lessonPlanId, data);
            } catch (err) {
                throw new Error(
                    resolveErrorMessage(
                        err as ApiError,
                        'Failed to prepare a learner task for this lesson.'
                    )
                );
            }
        },
        onSuccess: async (result) => {
            await invalidateAssignmentDependencies(
                queryClient,
                result.assignment.id,
                result.assignment.lesson_plan
            );
            emitLessonPlanDataChanged();
            emitSessionDataChanged();
        },
    });
}

export function useUpdateAssignment(currentCohortSubjectId?: number | null) {
    const queryClient = useQueryClient();
    const instructorAccess = useInstructorCohortAccess();
    const allowedCohortSubjectIds = useMemo(
        () => toIdSet(instructorAccess.cohortSubjectIdsKey),
        [instructorAccess.cohortSubjectIdsKey]
    );

    return useMutation({
        mutationFn: async ({ id, data }: { id: number; data: AssignmentUpdatePayload }) => {
            ensureInstructorCohortSubjectAccess(
                instructorAccess.isTeachingActor,
                allowedCohortSubjectIds,
                data.cohort_subject ?? currentCohortSubjectId
            );

            try {
                return await assignmentsAPI.update(id, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to update assignment.'));
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function useDeleteAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: DeleteAssignmentVariables) => {
            const normalized = normalizeDeleteAssignmentVariables(variables);
            try {
                await assignmentsAPI.delete(normalized.assignmentId);
                return normalized;
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to delete assignment.'));
            }
        },
        onSuccess: async ({ assignmentId, lessonPlanId, createdFromSessionId }) => {
            await invalidateAssignmentDependencies(queryClient, assignmentId, lessonPlanId);
            emitAssignmentOriginChanged({
                lesson_plan: lessonPlanId,
                created_from_session: createdFromSessionId,
            });
        },
    });
}

export function useRestoreAssignmentEvidence() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            assignmentId: number;
            lessonPlanId?: number | null;
            createdFromSessionId?: number | null;
        }): Promise<AssignmentRestoreEvidenceResponse> => {
            try {
                return await assignmentsAPI.restoreEvidence(variables.assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to restore assignment evidence.'));
            }
        },
        onSuccess: async (_result, variables) => {
            await invalidateAssignmentDependencies(queryClient, variables.assignmentId, variables.lessonPlanId);
            emitAssignmentOriginChanged({
                lesson_plan: variables.lessonPlanId ?? null,
                created_from_session: variables.createdFromSessionId ?? null,
            });
        },
    });
}

export function useDeleteAssignmentRecord() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            assignmentId: number;
            lessonPlanId?: number | null;
            createdFromSessionId?: number | null;
            data: AssignmentDeleteRecordPayload;
        }): Promise<AssignmentDeleteRecordResponse> => {
            try {
                return await assignmentsAPI.deleteRecord(variables.assignmentId, {
                    ...variables.data,
                    clientMutationId: variables.data.clientMutationId
                        ?? getStableClientMutationId(variables.data, 'assignment-delete-record'),
                });
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to delete assignment.'));
            }
        },
        onSuccess: async (_result, variables) => {
            await invalidateAssignmentDependencies(queryClient, variables.assignmentId, variables.lessonPlanId);
            emitAssignmentOriginChanged({
                lesson_plan: variables.lessonPlanId ?? null,
                created_from_session: variables.createdFromSessionId ?? null,
            });
        },
    });
}

export function usePublishAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            assignmentId: number;
            data?: AssignmentPublishPayload;
        }): Promise<AssignmentPublishResponse> => {
            const { assignmentId, data } = variables;
            try {
                return await assignmentsAPI.publish(assignmentId, {
                    ...(data ?? {}),
                    clientMutationId: data?.clientMutationId
                        ?? getStableClientMutationId(variables, 'assignment-publish'),
                });
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to publish assignment.'));
            }
        },
        onSuccess: async (result) => {
            await invalidateAssignmentDependencies(
                queryClient,
                result.assignment.id,
                result.assignment.lesson_plan
            );
            emitAssignmentOriginChanged(result.assignment);
        },
    });
}

export function useIssuePreparedAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            sessionId,
            data,
        }: {
            sessionId: number;
            data: IssuePreparedAssignmentPayload;
        }): Promise<IssuePreparedAssignmentResponse> => {
            try {
                return await sessionAPI.issuePreparedAssignment(sessionId, data);
            } catch (err) {
                throw new Error(
                    resolveErrorMessage(
                        err as ApiError,
                        'Failed to issue the learner task.'
                    )
                );
            }
        },
        onSuccess: async (result) => {
            await invalidateAssignmentDependencies(
                queryClient,
                result.assignment.id,
                result.assignment.lesson_plan
            );
            emitLessonPlanDataChanged();
            emitSessionDataChanged();
        },
    });
}

export function useCloseAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assignmentId: number) => {
            try {
                return await assignmentsAPI.close(assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to close assignment.'));
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function useArchiveAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assignmentId: number) => {
            try {
                return await assignmentsAPI.archive(assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to archive assignment.'));
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function useReopenAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assignmentId: number) => {
            try {
                return await assignmentsAPI.reopenLearnerWork(assignmentId);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to reopen assignment.'));
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function useReopenLearnerWork() {
    return useReopenAssignment();
}

export function useRestoreAssignmentToReview() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (assignmentId: number) => {
            try {
                return await assignmentsAPI.restoreToReview(assignmentId);
            } catch (err) {
                throw new Error(
                    resolveErrorMessage(err as ApiError, 'Failed to restore assignment to review.')
                );
            }
        },
        onSuccess: async (assignment) => {
            await invalidateAssignmentDependencies(queryClient, assignment.id, assignment.lesson_plan);
            emitAssignmentOriginChanged(assignment);
        },
    });
}

export function useCreateAssignmentGroup(assignmentId: number | null) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentGroupCreatePayload) => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.createAssignmentGroup(assignmentId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to create assignment group.'));
            }
        },
        onSuccess: async (result: AssignmentGroupCreateResponse) => {
            const firstGroup = result.groups[0] ?? null;
            await invalidateAssignmentGroupDependencies(
                queryClient,
                assignmentId ?? firstGroup?.assignment ?? null,
                firstGroup?.id ?? null
            );
        },
    });
}

export function useUpdateAssignmentGroup() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            data,
        }: {
            groupId: number;
            data: AssignmentGroupUpdatePayload;
        }) => {
            try {
                return await assignmentGroupAPI.update(groupId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to update assignment group.'));
            }
        },
        onSuccess: async (group) => {
            await invalidateAssignmentGroupDependencies(queryClient, group.assignment, group.id);
        },
    });
}

export function useDeleteAssignmentGroup() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            assignmentId,
            groupId,
            command,
        }: {
            assignmentId: number;
            groupId: number;
            command: AssignmentAudienceCommand;
        }) => {
            try {
                await assignmentGroupAPI.delete(groupId, command);
                return { assignmentId, groupId };
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to delete assignment group.'));
            }
        },
        onSuccess: async ({ assignmentId, groupId }) => {
            await invalidateAssignmentGroupDependencies(queryClient, assignmentId, groupId);
        },
    });
}

export function useAddAssignmentGroupMember() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            data,
        }: {
            groupId: number;
            data: AssignmentGroupMemberCreatePayload;
        }) => {
            try {
                return await assignmentGroupAPI.addMember(groupId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to add learner to group.'));
            }
        },
        onSuccess: async (group) => {
            await invalidateAssignmentGroupDependencies(queryClient, group.assignment, group.id);
        },
    });
}

export function useBulkAddAssignmentGroupMembers() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            data,
        }: {
            groupId: number;
            data: AssignmentGroupBulkMemberCreatePayload;
        }) => {
            try {
                return await assignmentGroupAPI.bulkAddMembers(groupId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to add learners to group.'));
            }
        },
        onSuccess: async (result: AssignmentGroupBulkMemberCreateResponse) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                result.group.assignment,
                result.group.id
            );
        },
    });
}

export function useRemoveAssignmentGroupMember() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            assignmentId,
            groupId,
            studentId,
            command,
        }: {
            assignmentId: number;
            groupId: number;
            studentId: number;
            command: AssignmentAudienceCommand;
        }) => {
            try {
                await assignmentGroupAPI.removeMember(groupId, studentId, command);
                return { assignmentId, groupId };
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to remove learner from group.'));
            }
        },
        onSuccess: async ({ assignmentId, groupId }) => {
            await invalidateAssignmentGroupDependencies(queryClient, assignmentId, groupId);
        },
    });
}

export function useUpdateAssignmentGroupMemberParticipation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            memberId,
            data,
        }: {
            assignmentId: number;
            groupId: number;
            memberId: number;
            data: AssignmentGroupMemberParticipationPayload;
        }) => {
            try {
                return await assignmentGroupAPI.updateMemberParticipation(groupId, memberId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to update learner participation.'));
            }
        },
        onSuccess: async (member, variables) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                variables.assignmentId,
                variables.groupId
            );
            if (member.group !== variables.groupId) {
                await invalidateAssignmentGroupDependencies(
                    queryClient,
                    variables.assignmentId,
                    member.group
                );
            }
        },
    });
}

export function useMoveAssignmentGroupMember() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            memberId,
            data,
        }: {
            assignmentId: number;
            groupId: number;
            memberId: number;
            data: AssignmentGroupMemberMovePayload;
        }) => {
            try {
                return await assignmentGroupAPI.moveMember(groupId, memberId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to move learner to another group.'));
            }
        },
        onSuccess: async (member, variables) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                variables.assignmentId,
                variables.groupId
            );
            await invalidateAssignmentGroupDependencies(
                queryClient,
                variables.assignmentId,
                member.group
            );
        },
    });
}

export function useAutoGenerateAssignmentGroups(assignmentId: number | null) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentAutoGenerateGroupsPayload) => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.autoGenerateGroups(assignmentId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to generate groups.'));
            }
        },
        onSuccess: async (result: AssignmentAutoGenerateGroupsResponse) => {
            const firstGroup = result.groups[0] ?? null;
            await invalidateAssignmentGroupDependencies(
                queryClient,
                assignmentId ?? firstGroup?.assignment ?? null,
                firstGroup?.id ?? null
            );
        },
    });
}

export function useCopyAssignmentGroupsFromSource(assignmentId: number | null) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentGroupCopyFromPayload) => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.copyGroupsFromSource(assignmentId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to reuse assignment groups.'));
            }
        },
        onSuccess: async (result: AssignmentGroupCopyFromResponse) => {
            const firstGroup = result.groups[0] ?? null;
            await invalidateAssignmentGroupDependencies(
                queryClient,
                assignmentId ?? firstGroup?.assignment ?? null,
                firstGroup?.id ?? null
            );
            await queryClient.invalidateQueries({
                queryKey: assignmentKeys.groupReuseSources(assignmentId),
            });
        },
    });
}

export function useCreateAssignmentRecipients(assignmentId: number | null) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentRecipientSelectionPayload) => {
            if (!assignmentId) {
                throw new Error('Assignment id is required.');
            }

            try {
                return await assignmentsAPI.createRecipients(assignmentId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to assign recipients.'));
            }
        },
        onSuccess: async () => {
            await invalidateAssignmentDependencies(queryClient, assignmentId);
        },
    });
}

export function useCreateAssignmentRecipient() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentRecipientCreatePayload) => {
            try {
                return await assignmentRecipientAPI.create(data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to create assignment recipient.'));
            }
        },
        onSuccess: async (recipient: AssignmentRecipient) => {
            await invalidateAssignmentDependencies(queryClient, recipient.assignment);
        },
    });
}

export function useCreateAssignmentSubmission() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentSubmissionCreatePayload) => {
            try {
                return await assignmentSubmissionAPI.create(data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to submit assignment response.'));
            }
        },
        onSuccess: async (submission: AssignmentSubmission) => {
            await invalidateAssignmentDependencies(queryClient, submission.assignment);
        },
    });
}

export function useCreateAssignmentGroupSubmission() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            groupId,
            data,
        }: {
            groupId: number;
            data: AssignmentGroupSubmissionCreatePayload;
        }) => {
            try {
                return await assignmentGroupAPI.createSubmission(groupId, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to record group submission.'));
            }
        },
        onSuccess: async (submission) => {
            await invalidateAssignmentGroupDependencies(queryClient, submission.assignment, submission.group);
        },
    });
}

export function useCreateAssignmentEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentEvaluationCreatePayload) => {
            try {
                return await assignmentEvaluationAPI.create(data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to create assignment evaluation.'));
            }
        },
        onSuccess: async (evaluation) => {
            await invalidateAssignmentDependencies(queryClient, evaluation.assignment);
            await queryClient.invalidateQueries({
                queryKey: assignmentKeys.evaluationDetail(evaluation.id),
            });
        },
    });
}

export function useAssignmentBulkReview(assignmentId: number | null, markingRevision: number | null) {
    const queryClient = useQueryClient();
    const { user, activeOrg, workspaceGeneration } = useAuth();
    const protectionScopeAssignmentId = assignmentId;
    const protection = useClassroomDraft({
        scope: user?.id && activeOrg?.id && assignmentId
            ? { userId: user.id, organizationId: activeOrg.id, domain: 'assignment-marking', recordId: assignmentId }
            : null,
        enabled: Boolean(user?.id && activeOrg?.id && assignmentId),
        workspaceGeneration,
        validate: (payload) => {
            const pending = payload.pendingOperation;
            if (!pending) return true;
            const content = pending.content as { assignmentId?: unknown; data?: { expected_revision?: unknown } };
            return content.assignmentId === assignmentId
                && content.data?.expected_revision === pending.expectedRevision;
        },
    });

    const mutation = useMutation({
        mutationFn: async ({
            assignmentId,
            data,
        }: {
            assignmentId: number;
            data: AssignmentBulkReviewPayload;
        }): Promise<AssignmentBulkReviewResponse> => {
            try {
                if (assignmentId !== protectionScopeAssignmentId) {
                    throw new Error('The assignment changed before this marking save could start.');
                }
                const capturedAuthority = protection.captureAuthority();
                const existing = protection.payload.pendingOperation;
                const submitted = existing?.submittedDraft ?? protection.snapshot();
                const content = existing?.content as { assignmentId: number; data: AssignmentBulkReviewPayload } | undefined;
                const exact = content ?? {
                    assignmentId,
                    data: {
                        ...data,
                        expected_revision: markingRevision ?? data.expected_revision,
                        operation_id: createClientMutationId('assignment-bulk-review'),
                    },
                };
                if (!existing) {
                    protection.updatePayload((current) => ({
                        ...current,
                        pendingOperation: {
                            operationId: exact.data.operation_id!,
                            expectedRevision: exact.data.expected_revision,
                            content: exact,
                            submittedDraft: submitted,
                            createdAt: new Date().toISOString(),
                        },
                    }));
                }
                const protectedSnapshot = protection.snapshot();
                assertExactPendingOperation(
                    protectedSnapshot,
                    exact.data.operation_id!,
                    exact,
                );
                await protection.persistSnapshot(protectedSnapshot);
                const response = await assignmentsAPI.bulkReview(exact.assignmentId, exact.data);
                protection.assertCurrentAuthority(capturedAuthority);
                protection.updatePayload((current) => {
                    const acknowledged = acknowledgeDraft(current, submitted.payload);
                    if (acknowledged.pendingOperation?.operationId !== exact.data.operation_id) return acknowledged;
                    const next = { ...acknowledged };
                    delete next.pendingOperation;
                    return next;
                });
                return response;
            } catch (err) {
                const apiError = err as ApiError;
                const status = apiError.response?.status;
                const definitive = typeof status === 'number'
                    && status >= 400 && status < 500 && ![408, 425, 429].includes(status);
                if (definitive) {
                    const operationId = protection.snapshot().payload.pendingOperation?.operationId;
                    if (operationId) {
                        protection.updatePayload((current) => {
                            if (current.pendingOperation?.operationId !== operationId) return current;
                            const next = { ...current };
                            delete next.pendingOperation;
                            return next;
                        });
                    }
                }
                throw apiError;
            }
        },
        onSuccess: async (_, variables) => {
            await invalidateAssignmentDependencies(queryClient, variables.assignmentId);
        },
    });
    const pending = protection.payload.pendingOperation?.content as {
        assignmentId: number;
        data: AssignmentBulkReviewPayload;
    } | undefined;
    return {
        ...mutation,
        hasPendingOperation: Boolean(pending),
        resolvePendingOperation: async () => {
            if (!pending) return null;
            return mutation.mutateAsync(pending);
        },
    };
}

export function useUpdateAssignmentEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            id,
            data,
        }: {
            id: number;
            data: AssignmentEvaluationUpdatePayload;
        }) => {
            try {
                return await assignmentEvaluationAPI.update(id, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to update assignment evaluation.'));
            }
        },
        onSuccess: async (evaluation) => {
            await invalidateAssignmentDependencies(queryClient, evaluation.assignment);
            await queryClient.invalidateQueries({
                queryKey: assignmentKeys.evaluationDetail(evaluation.id),
            });
        },
    });
}

export function useCreateAssignmentGroupEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: AssignmentGroupEvaluationCreatePayload) => {
            try {
                return await assignmentGroupEvaluationAPI.create(data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to create group evaluation.'));
            }
        },
        onSuccess: async (evaluation) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                evaluation.assignment,
                evaluation.group,
                evaluation.id
            );
        },
    });
}

export function useUpdateAssignmentGroupEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            id,
            data,
        }: {
            id: number;
            data: AssignmentGroupEvaluationUpdatePayload;
        }) => {
            try {
                return await assignmentGroupEvaluationAPI.update(id, data);
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to update group evaluation.'));
            }
        },
        onSuccess: async (evaluation) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                evaluation.assignment,
                evaluation.group,
                evaluation.id
            );
        },
    });
}

export function useBridgeAssignmentEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            assignmentId: number;
            evaluationId: number;
        }): Promise<AssignmentEvidenceBridgeResponse> => {
            try {
                return await assignmentEvaluationAPI.bridgeToEvidence(variables.evaluationId, {
                    clientMutationId: getStableClientMutationId(variables, 'assignment-evidence'),
                });
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to bridge evaluation to evidence.'));
            }
        },
        onSuccess: async (_, variables) => {
            await invalidateAssignmentDependencies(queryClient, variables.assignmentId);
            await queryClient.invalidateQueries({
                queryKey: assignmentKeys.evaluationDetail(variables.evaluationId),
            });
        },
    });
}

export function useBridgeAssignmentGroupEvaluation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            assignmentId: number;
            groupId: number;
            evaluationId: number;
        }): Promise<AssignmentGroupEvidenceBridgeResponse> => {
            try {
                return await assignmentGroupEvaluationAPI.bridgeToEvidence(variables.evaluationId, {
                    clientMutationId: getStableClientMutationId(variables, 'assignment-group-evidence'),
                });
            } catch (err) {
                throw new Error(resolveErrorMessage(err as ApiError, 'Failed to bridge group evaluation to evidence.'));
            }
        },
        onSuccess: async (_, variables) => {
            await invalidateAssignmentGroupDependencies(
                queryClient,
                variables.assignmentId,
                variables.groupId,
                variables.evaluationId
            );
        },
    });
}
