'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { emitLessonPlanDataChanged, subscribeToLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { emitSessionDataChanged } from '@/app/core/lib/sessionEvents';
import { withOperationalScope } from '@/app/core/lib/academicScope';
import type { PaginatedResponse } from '@/app/core/types/api';
import type { LessonPlanCurriculumContext } from '@/app/core/types/lessonPlanCurriculum';
import { resolveErrorMessage } from '@/app/core/types/errors';
import type { ApiError } from '@/app/core/types/errors';
import type {
    AvailableLessonPlanParticipatingCohortsResponse,
    GenerateLessonPlanPayload,
    GenerateLessonPlanResponse,
    LessonPlanAssignmentDraftResponse,
    LessonPlan,
    LessonPlanComplianceQueryParams,
    LessonPlanComplianceResponse,
    LessonPlanCreatePayload,
    LessonGapSuggestion,
    LessonPlanQueryParams,
    LessonPlanUpdatePayload,
    MarkUsedPayload,
    ReviewLessonPlanPayload,
    SaveLessonFollowUpSelectionsPayload,
    ScheduleLessonPayload,
    ScheduleLessonResponse,
} from '@/app/core/types/lessonPlans';

export function useLessonFollowUpSelections() {
    return useProtectedCommand({
        domain: 'lesson-follow-up-selections',
        recordId: 'lesson-generation',
        execute: async ({ lessonPlanId, ...payload }: SaveLessonFollowUpSelectionsPayload & {
            lessonPlanId: number;
        }) => {
            const result = await lessonPlanAPI.saveFollowUpSelections(lessonPlanId, payload);
            return { lessonPlanId, ...result };
        },
    });
}

export function useLessonGapSuggestions(args: {
    cohortSubjectId: number | null;
    subStrandId: number | null;
    outcomeIds: number[];
}) {
    const { cohortSubjectId, subStrandId } = args;
    const [suggestions, setSuggestions] = useState<LessonGapSuggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const outcomeKey = args.outcomeIds.join(',');

    useEffect(() => {
        let active = true;
        if (!cohortSubjectId || !subStrandId) {
            setSuggestions([]);
            setLoading(false);
            setError(null);
            return () => { active = false; };
        }
        setLoading(true);
        setError(null);
        void lessonPlanAPI.getGapSuggestions({
            cohort_subject: cohortSubjectId,
            sub_strand: subStrandId,
            outcomes: outcomeKey ? outcomeKey.split(',').map(Number) : [],
        }).then((rows) => {
            if (active) setSuggestions(rows.slice(0, 3));
        }).catch((reason: ApiError) => {
            if (active) {
                setSuggestions([]);
                setError(resolveErrorMessage(reason, 'Confirmed learning gaps could not be loaded.'));
            }
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [cohortSubjectId, subStrandId, outcomeKey, reloadKey]);

    return { suggestions, loading, error, reload: () => setReloadKey((current) => current + 1) };
}

function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
    return Array.isArray(data) ? data : data?.results ?? [];
}

function getStatusCode(error: ApiError): number | null {
    const status = error?.response?.status;
    return typeof status === 'number' ? status : null;
}

function getLessonPlanListMessage(error: ApiError): string {
    return resolveErrorMessage(error, 'We could not load lesson plans. Try again.');
}

function getLessonPlanDetailMessage(error: ApiError): string {
    const status = getStatusCode(error);

    if (status === 403) {
        return 'You do not have access to this lesson plan.';
    }

    if (status === 404) {
        return 'This lesson plan could not be found.';
    }

    return resolveErrorMessage(error, 'We could not load this lesson plan. Try again.');
}

function getLessonPlanExportMessage(error: ApiError): string {
    const status = getStatusCode(error);
    const message = resolveErrorMessage(error, 'Could not export the lesson plan PDF.');

    if (
        status === 503
        && message.toLowerCase().includes('pdf export is not configured')
    ) {
        return 'PDF export is not configured on the server yet.';
    }

    return 'Could not export the lesson plan PDF.';
}

function getLessonPlanCreateMessage(error: ApiError, fallback: string): string {
    const status = getStatusCode(error);

    if (status === 403) {
        return 'You cannot plan a lesson for this class subject.';
    }

    return resolveErrorMessage(error, fallback);
}

function getLessonPlanGenerateMessage(error: ApiError, fallback: string): string {
    return getLessonPlanCreateMessage(error, fallback);
}

function replaceLessonPlan(items: LessonPlan[], updated: LessonPlan): LessonPlan[] {
    const nextItems = items.map((item) => (item.id === updated.id ? updated : item));

    if (nextItems.some((item) => item.id === updated.id)) {
        return nextItems;
    }

    return [updated, ...items];
}

export const useLessonPlans = (
    params?: LessonPlanQueryParams,
    options: { enabled?: boolean } = {},
) => {
    const enabled = options.enabled ?? true;
    const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
    const [loading, setLoading] = useState(enabled);
    const [error, setError] = useState<string | null>(null);
    const [errorStatus, setErrorStatus] = useState<number | null>(null);

    const requestFilters = useMemo(
        () => withOperationalScope({
            scope: params?.scope,
            search: params?.search,
            status: params?.status,
            term: params?.term,
            cohort_subject: params?.cohort_subject,
            subject: params?.subject,
            cohort: params?.cohort,
            session: params?.session,
            page: params?.page,
            page_size: params?.page_size,
            ordering: params?.ordering,
        }),
        [
            params?.scope,
            params?.cohort,
            params?.ordering,
            params?.page,
            params?.page_size,
            params?.search,
            params?.session,
            params?.status,
            params?.cohort_subject,
            params?.subject,
            params?.term,
        ]
    );

    const fetchLessonPlans = useCallback(async () => {
        if (!enabled) {
            setLessonPlans([]);
            setLoading(false);
            setError(null);
            setErrorStatus(null);
            return;
        }

        try {
            setLoading(true);
            const data = await lessonPlanAPI.getAll(requestFilters);
            setLessonPlans(unwrapList(data));
            setError(null);
            setErrorStatus(null);
        } catch (err) {
            const apiError = err as ApiError;
            setLessonPlans([]);
            setError(getLessonPlanListMessage(apiError));
            setErrorStatus(getStatusCode(apiError));
        } finally {
            setLoading(false);
        }
    }, [enabled, requestFilters]);

    useEffect(() => {
        void fetchLessonPlans();
    }, [fetchLessonPlans]);

    useEffect(() => {
        return subscribeToLessonPlanDataChanged(() => {
            if (enabled) {
                void fetchLessonPlans();
            }
        });
    }, [enabled, fetchLessonPlans]);

    const createLessonPlan = async (payload: LessonPlanCreatePayload): Promise<LessonPlan> => {
        try {
            const created = await lessonPlanAPI.create(payload);
            setLessonPlans((prev) => [created, ...prev]);
            return created;
        } catch (err) {
            throw new Error(
                getLessonPlanCreateMessage(err as ApiError, 'Failed to create lesson plan.')
            );
        }
    };

    const updateLessonPlan = async (id: number, payload: LessonPlanUpdatePayload): Promise<LessonPlan> => {
        try {
            const current = lessonPlans.find((plan) => plan.id === id);
            if (!current) throw new Error('Refresh this lesson plan before editing it.');
            const updated = await lessonPlanAPI.update(id, {
                ...payload, operation_id: crypto.randomUUID(),
                expected_revision: current.content_revision,
            });
            setLessonPlans((prev) => replaceLessonPlan(prev, updated));
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const deleteLessonPlan = async (id: number): Promise<void> => {
        try {
            await lessonPlanAPI.delete(id);
            setLessonPlans((prev) => prev.filter((item) => item.id !== id));
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const markReviewed = async (id: number, payload: ReviewLessonPlanPayload = {}): Promise<LessonPlan> => {
        try {
            const updated = await lessonPlanAPI.markReviewed(id, payload);
            setLessonPlans((prev) => replaceLessonPlan(prev, updated));
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const markUsed = async (id: number, payload: MarkUsedPayload): Promise<LessonPlan> => {
        try {
            const updated = await lessonPlanAPI.markUsed(id, payload);
            setLessonPlans((prev) => replaceLessonPlan(prev, updated));
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const archive = async (id: number): Promise<LessonPlan> => {
        try {
            const updated = await lessonPlanAPI.archive(id);
            setLessonPlans((prev) => replaceLessonPlan(prev, updated));
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const restore = async (id: number): Promise<LessonPlan> => {
        try {
            const updated = await lessonPlanAPI.restore(id);
            setLessonPlans((prev) => replaceLessonPlan(prev, updated));
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    return {
        lessonPlans,
        loading,
        error,
        errorStatus,
        refetch: fetchLessonPlans,
        createLessonPlan,
        updateLessonPlan,
        deleteLessonPlan,
        markReviewed,
        markUsed,
        archive,
        restore,
    };
};

export function useLessonPlanCompliance(params: LessonPlanComplianceQueryParams | null) {
    const [data, setData] = useState<LessonPlanComplianceResponse | null>(null);
    const [loading, setLoading] = useState(Boolean(params));
    const [error, setError] = useState<string | null>(null);

    const fetchCompliance = useCallback(async () => {
        if (!params) {
            setData(null);
            setLoading(false);
            setError(null);
            return;
        }

        try {
            setLoading(true);
            const response = await lessonPlanAPI.getCompliance(params);
            setData(response);
            setError(null);
        } catch (err) {
            setData(null);
            setError(resolveErrorMessage(err as ApiError, 'We could not load lesson plan compliance.'));
        } finally {
            setLoading(false);
        }
    }, [params]);

    useEffect(() => {
        void fetchCompliance();
    }, [fetchCompliance]);

    return {
        data,
        loading,
        error,
        refetch: fetchCompliance,
    };
}

export const useLessonPlanDetail = (
    lessonPlanId: number | null,
    options?: { authorityMode?: 'teaching' | 'supervision' | null },
) => {
    const { workspaceGeneration } = useAuth();
    const generationRef = useRef(workspaceGeneration);
    generationRef.current = workspaceGeneration;
    const [lessonPlan, setLessonPlan] = useState<LessonPlan | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [errorStatus, setErrorStatus] = useState<number | null>(null);
    const protectedEdit = useProtectedCommand<
        LessonPlanUpdatePayload & { operation_id: string; expected_revision: number },
        LessonPlan
    >({
        domain: 'lesson-plan-edit', recordId: lessonPlanId,
        execute: (content) => lessonPlanAPI.update(lessonPlanId!, content),
    });

    const fetchLessonPlan = useCallback(async () => {
        const requestedGeneration = workspaceGeneration;
        if (!lessonPlanId) {
            setLessonPlan(null);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const data = await lessonPlanAPI.getById(lessonPlanId, {
                authority_mode: options?.authorityMode ?? null,
            });
            if (generationRef.current !== requestedGeneration) return;
            setLessonPlan(data);
            setError(null);
            setErrorStatus(null);
        } catch (err) {
            if (generationRef.current !== requestedGeneration) return;
            const apiError = err as ApiError;
            setLessonPlan(null);
            setError(getLessonPlanDetailMessage(apiError));
            setErrorStatus(getStatusCode(apiError));
        } finally {
            if (generationRef.current === requestedGeneration) setLoading(false);
        }
    }, [lessonPlanId, options?.authorityMode, workspaceGeneration]);

    useEffect(() => {
        setLessonPlan(null);
        void fetchLessonPlan();
    }, [fetchLessonPlan]);

    const updateLessonPlan = async (payload: LessonPlanUpdatePayload): Promise<LessonPlan> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            if (!lessonPlan) throw new Error('Refresh this lesson plan before editing it.');
            const updated = await protectedEdit.submit((operationId) => ({
                ...payload, operation_id: operationId,
                expected_revision: lessonPlan.content_revision,
            }));
            if (updated.mutation?.response_is_current) setLessonPlan(updated);
            else await fetchLessonPlan();
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const deleteLessonPlan = async (): Promise<void> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            await lessonPlanAPI.delete(lessonPlanId);
            setLessonPlan(null);
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const markReviewed = async (payload: ReviewLessonPlanPayload = {}): Promise<LessonPlan> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            const updated = await lessonPlanAPI.markReviewed(lessonPlanId, payload);
            setLessonPlan(updated);
            return updated;
        } catch (err) {
            const apiError = err as ApiError;
            throw Object.assign(new Error(getLessonPlanDetailMessage(apiError)), {
                response: apiError.response,
            });
        }
    };

    const markUsed = async (payload: MarkUsedPayload): Promise<LessonPlan> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            const updated = await lessonPlanAPI.markUsed(lessonPlanId, payload);
            setLessonPlan(updated);
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const archive = async (): Promise<LessonPlan> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            const updated = await lessonPlanAPI.archive(lessonPlanId);
            setLessonPlan(updated);
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const restore = async (): Promise<LessonPlan> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            const updated = await lessonPlanAPI.restore(lessonPlanId);
            setLessonPlan(updated);
            return updated;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const scheduleLesson = async (
        payload: ScheduleLessonPayload,
    ): Promise<ScheduleLessonResponse> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            const response = await lessonPlanAPI.schedule(lessonPlanId, payload);
            setLessonPlan(response.lesson_plan);
            emitLessonPlanDataChanged();
            emitSessionDataChanged();
            return response;
        } catch (err) {
            throw new Error(getLessonPlanDetailMessage(err as ApiError));
        }
    };

    const createAssignmentDraft = async (): Promise<LessonPlanAssignmentDraftResponse> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            return await lessonPlanAPI.createAssignmentDraft(lessonPlanId);
        } catch (err) {
            throw new Error(
                resolveErrorMessage(
                    err as ApiError,
                    'Failed to prepare an assignment draft.'
                )
            );
        }
    };

    const exportPdf = async (): Promise<{ blob: Blob; fileName: string }> => {
        if (!lessonPlanId) {
            throw new Error('This lesson plan could not be found.');
        }

        try {
            return await lessonPlanAPI.exportPdf(lessonPlanId);
        } catch (err) {
            throw new Error(getLessonPlanExportMessage(err as ApiError));
        }
    };

    return {
        lessonPlan,
        loading,
        error,
        errorStatus,
        refetch: fetchLessonPlan,
        updateLessonPlan,
        hasPendingEdit: protectedEdit.hasPendingOperation,
        editDraftRows: protectedEdit.draftRows,
        setEditDraftField: protectedEdit.setDraftField,
        clearEditDraftField: protectedEdit.clearDraftField,
        recoverPendingEdit: async () => {
            const result = await protectedEdit.resolvePendingOperation();
            if (result) await fetchLessonPlan();
            return result;
        },
        deleteLessonPlan,
        markReviewed,
        markUsed,
        archive,
        restore,
        scheduleLesson,
        createAssignmentDraft,
        exportPdf,
    };
};

export const useGenerateLessonPlan = () => {
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errorStatus, setErrorStatus] = useState<number | null>(null);
    const [result, setResult] = useState<GenerateLessonPlanResponse | null>(null);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    const clearResult = useCallback(() => {
        setResult(null);
    }, []);

    const generateLessonPlan = async (
        lessonPlanId: number,
        payload: GenerateLessonPlanPayload
    ): Promise<GenerateLessonPlanResponse> => {
        try {
            setSubmitting(true);
            setError(null);
            setErrorStatus(null);
            const response = await lessonPlanAPI.generate(lessonPlanId, payload);
            setResult(response);
            return response;
        } catch (err) {
            const apiError = err as ApiError;
            const message = getLessonPlanGenerateMessage(
                apiError,
                'Failed to generate lesson plan.'
            );
            const status = getStatusCode(apiError);
            setResult(null);
            setError(message);
            setErrorStatus(status);
            throw Object.assign(new Error(message), { status });
        } finally {
            setSubmitting(false);
        }
    };

    return {
        generateLessonPlan,
        submitting,
        error,
        errorStatus,
        result,
        clearError,
        clearResult,
    };
};

export const useCreateLessonPlan = () => {
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errorStatus, setErrorStatus] = useState<number | null>(null);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    const createLessonPlan = async (payload: LessonPlanCreatePayload): Promise<LessonPlan> => {
        try {
            setSubmitting(true);
            setError(null);
            setErrorStatus(null);
            return await lessonPlanAPI.create(payload);
        } catch (err) {
            const apiError = err as ApiError;
            const message = getLessonPlanCreateMessage(
                apiError,
                'Failed to create lesson plan.'
            );
            setError(message);
            setErrorStatus(getStatusCode(apiError));
            throw new Error(message);
        } finally {
            setSubmitting(false);
        }
    };

    return {
        createLessonPlan,
        submitting,
        error,
        errorStatus,
        clearError,
    };
};

export const useLessonPlanCurriculumContext = (
    cohortSubjectId: number | null,
    termId?: number | null,
) => {
    const [curriculumContext, setCurriculumContext] = useState<LessonPlanCurriculumContext | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errorStatus, setErrorStatus] = useState<number | null>(null);

    const fetchCurriculumContext = useCallback(async () => {
        if (!cohortSubjectId) {
            setCurriculumContext(null);
            setLoading(false);
            setError(null);
            setErrorStatus(null);
            return null;
        }

        try {
            setLoading(true);
            setCurriculumContext(null);
            setError(null);
            setErrorStatus(null);
            const data = await lessonPlanAPI.getCurriculumContext(cohortSubjectId, termId);
            setCurriculumContext(data);
            return data;
        } catch (err) {
            const apiError = err as ApiError;
            setCurriculumContext(null);
            setError(
                resolveErrorMessage(
                    apiError,
                    'We could not load lesson planning for this class subject.'
                )
            );
            setErrorStatus(getStatusCode(apiError));
            return null;
        } finally {
            setLoading(false);
        }
    }, [cohortSubjectId, termId]);

    useEffect(() => {
        void fetchCurriculumContext();
    }, [fetchCurriculumContext]);

    return {
        curriculumContext,
        loading,
        error,
        errorStatus,
        refetch: fetchCurriculumContext,
    };
};

export const useAvailableLessonPlanParticipatingCohortSubjects = (
    lessonPlanId: number | null,
    enabled = true,
) => {
    const [data, setData] = useState<AvailableLessonPlanParticipatingCohortsResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchAvailableParticipatingCohortSubjects = useCallback(async () => {
        if (!lessonPlanId || !enabled) {
            setData(null);
            setLoading(false);
            setError(null);
            return null;
        }

        try {
            setLoading(true);
            setError(null);
            const response = await lessonPlanAPI.getAvailableParticipatingCohortSubjects(lessonPlanId);
            setData(response);
            return response;
        } catch (err) {
            setData(null);
            setError(
                resolveErrorMessage(
                    err as ApiError,
                    'We could not load compatible participating classes.'
                )
            );
            return null;
        } finally {
            setLoading(false);
        }
    }, [enabled, lessonPlanId]);

    useEffect(() => {
        void fetchAvailableParticipatingCohortSubjects();
    }, [fetchAvailableParticipatingCohortSubjects]);

    return {
        data,
        cohortSubjects: data?.results ?? [],
        loading,
        error,
        refetch: fetchAvailableParticipatingCohortSubjects,
    };
};
