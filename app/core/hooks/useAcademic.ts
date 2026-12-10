import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  academicYearAPI,
  academicLifecycleAPI,
  termAPI,
  termCalendarEventAPI,
  curriculumAPI,
  subjectAPI,
  cohortAPI,
  cohortSubjectAPI,
  learnerSubjectOptionsAPI,
} from '@/app/core/api/academic';
import {
  AcademicYear,
  AcademicLifecycleContext,
  Term,
  TermCalendarEvent,
  Curriculum,
  Subject,
  SubjectDetail,
  Cohort,
  CohortDetail,
  CohortSubject,
  LearnerSubjectOption,
  AcademicYearTransitionRequest,
  AcademicYearTransitionResult,
} from '@/app/core/types/academic';
import { useOrganizationContext } from '@/app/context/OrganizationContext';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import {
  ApiError,
  ApiErrorWithCode,
  extractErrorCode,
  resolveErrorMessage,
} from '@/app/core/types/errors';
import { academicKeys, dashboardKeys } from '@/app/core/lib/queryKeys';
import { filterByTeachingProjection } from '@/app/core/lib/teachingProjectionBoundary';
import { useAuth } from '@/app/context/AuthContext';

const STABLE_REFERENCE_STALE_TIME = 5 * 60_000;
const CURRENT_CONTEXT_STALE_TIME = 60_000;

export interface CohortFilters {
  term?: number;
  scope?: 'current' | 'historical' | 'upcoming' | 'all';
  academic_year?: number;
  curriculum?: number;
  curriculum_type?: string;
  organization?: number;
  level?: string;
}

function toIdSet(idsKey: string): Set<number> {
  if (!idsKey) return new Set<number>();
  return new Set(
    idsKey
      .split(',')
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value)),
  );
}

function wrapApiMutationError(err: unknown, fallback: string): ApiErrorWithCode {
  if (err instanceof Error) {
    return err as ApiErrorWithCode;
  }
  const apiError = err as ApiError;
  const wrapped = new Error(resolveErrorMessage(apiError, fallback)) as ApiErrorWithCode;
  Object.assign(wrapped, err);
  wrapped.code = extractErrorCode(apiError);
  wrapped.response = apiError.response;
  return wrapped;
}

async function runPostMutationRefresh(refresh: () => Promise<void>): Promise<void> {
  try {
    await refresh();
  } catch {
    console.warn('Academic data was saved, but dependent views could not be refreshed.');
  }
}

export function useAcademicLifecycleContext(
  options: {
    enabled?: boolean;
    curriculumId?: number | null;
    cohortId?: number | null;
    cohortSubjectId?: number | null;
    refetchOnMount?: boolean | 'always';
  } = {},
) {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const enabled = options.enabled ?? true;

  return useQuery<AcademicLifecycleContext, Error>({
    queryKey: [
      ...academicKeys.currentContext.detail(organizationId),
      user?.id ?? null,
      activeOperatingContext,
      workspaceGeneration,
      options.curriculumId ?? null,
      options.cohortId ?? null,
      options.cohortSubjectId ?? null,
    ],
    queryFn: async () => {
      try {
        return await academicLifecycleAPI.getCurrentContext({
          ...(organizationId ? { organization: organizationId } : {}),
          ...(options.curriculumId ? { curriculum: options.curriculumId } : {}),
          ...(options.cohortId ? { cohort: options.cohortId } : {}),
          ...(options.cohortSubjectId ? { cohort_subject: options.cohortSubjectId } : {}),
        });
      } catch (err) {
        throw Object.assign(
          new Error(resolveErrorMessage(err as ApiError, 'Failed to load academic context')),
          { cause: err },
        );
      }
    },
    enabled,
    refetchOnMount: options.refetchOnMount,
    staleTime: CURRENT_CONTEXT_STALE_TIME,
  });
}

// ── useAcademicYears ──────────────────────────────────────────────────────

export const useAcademicYears = () => {
  const { organizationId } = useOrganizationContext();
  const qc = useQueryClient();
  const queryKey = academicKeys.academicYears.list(organizationId);
  const query = useQuery<AcademicYear[], Error>({
    queryKey,
    queryFn: async () => {
      const params: { organization?: number } = {};
      if (organizationId) params.organization = organizationId;
      const data = await academicYearAPI.getAll(params);
      return Array.isArray(data) ? data : ((data as { results?: AcademicYear[] })?.results ?? []);
    },
    staleTime: CURRENT_CONTEXT_STALE_TIME,
  });

  const invalidateYearDependents = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: academicKeys.academicYears.current(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.currentContext.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.currentTerm.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.terms.all }),
      qc.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
  }, [organizationId, qc]);

  const createAcademicYear = async (data: Partial<AcademicYear>) => {
    let newYear: AcademicYear;
    try {
      newYear = await academicYearAPI.create(data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to create academic year');
    }
    qc.setQueryData<AcademicYear[]>(queryKey, (prev = []) => [newYear, ...prev]);
    await runPostMutationRefresh(invalidateYearDependents);
    return newYear;
  };

  const updateAcademicYear = async (id: number, data: Partial<AcademicYear>) => {
    let updated: AcademicYear;
    try {
      updated = await academicYearAPI.update(id, data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to update academic year');
    }
    qc.setQueryData<AcademicYear[]>(queryKey, (prev = []) =>
      prev.map((y) => (y.id === id ? updated : y)),
    );
    await runPostMutationRefresh(invalidateYearDependents);
    return updated;
  };

  const deleteAcademicYear = async (id: number) => {
    try {
      await academicYearAPI.delete(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to delete academic year');
    }
    qc.setQueryData<AcademicYear[]>(queryKey, (prev = []) => prev.filter((y) => y.id !== id));
    await runPostMutationRefresh(invalidateYearDependents);
  };

  const setCurrentYear = async (id: number) => {
    let updated: AcademicYear;
    try {
      updated = await academicYearAPI.setCurrent(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to set current year');
    }
    qc.setQueryData<AcademicYear[]>(queryKey, (prev = []) =>
      prev.map((y) =>
        y.curriculum === updated.curriculum ? { ...y, is_current: y.id === id } : y,
      ),
    );
    await runPostMutationRefresh(invalidateYearDependents);
    return updated;
  };

  return {
    academicYears: query.data ?? [],
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: query.refetch,
    createAcademicYear,
    updateAcademicYear,
    deleteAcademicYear,
    setCurrentYear,
  };
};

export const useAcademicYearTransition = (
  destinationYearId: number,
  options: { includePendingSubjectSetups?: boolean } = {},
) => {
  const { organizationId } = useOrganizationContext();
  const { user, workspaceGeneration } = useAuth();
  const qc = useQueryClient();
  const observedProgress = useRef(new Map<number, number>());
  useEffect(() => {
    observedProgress.current.clear();
  }, [organizationId, user?.id, workspaceGeneration]);
  const transitionResultsKey = [
    'academic-year-transition-results',
    organizationId,
    user?.id,
    workspaceGeneration,
    destinationYearId,
  ] as const;
  const pendingSubjectSetupsKey = [
    'academic-year-transition-pending-subjects',
    organizationId,
    user?.id,
    workspaceGeneration,
    destinationYearId,
  ] as const;
  const existingQuery = useQuery({
    queryKey: transitionResultsKey,
    queryFn: () => academicYearAPI.getTransitionResults(destinationYearId),
    enabled: Boolean(organizationId && user) && destinationYearId > 0,
    staleTime: 0,
  });
  const pendingSubjectSetupsQuery = useQuery({
    queryKey: pendingSubjectSetupsKey,
    queryFn: () => academicYearAPI.getPendingSubjectSetups(destinationYearId),
    enabled:
      Boolean(organizationId && user) &&
      destinationYearId > 0 &&
      Boolean(options.includePendingSubjectSetups),
    staleTime: 0,
  });

  const refreshAffectedData = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: academicKeys.currentContext.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.currentTerm.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.terms.all }),
      qc.invalidateQueries({ queryKey: ['my-teaching-load'] }),
      qc.invalidateQueries({ queryKey: ['cbc', 'my-teaching-load'] }),
      qc.invalidateQueries({ queryKey: academicKeys.academicYears.list(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.cohorts.all }),
      qc.invalidateQueries({ queryKey: academicKeys.cohortSubjects.all }),
      qc.invalidateQueries({ queryKey: academicKeys.students.all }),
      qc.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
  }, [organizationId, qc]);

  useEffect(() => {
    let changed = false;
    for (const row of existingQuery.data?.results ?? []) {
      const previous = observedProgress.current.get(row.id);
      if (previous !== undefined && row.summary.COMPLETED > previous) changed = true;
      observedProgress.current.set(row.id, row.summary.COMPLETED);
    }
    if (changed) void refreshAffectedData();
  }, [existingQuery.data, refreshAffectedData]);

  const previewMutation = useMutation({
    mutationFn: (request: AcademicYearTransitionRequest) =>
      academicYearAPI.previewTransition(destinationYearId, request),
  });
  const learnerReviewMutation = useMutation({
    mutationFn: ({
      request,
      filters,
    }: {
      request: AcademicYearTransitionRequest;
      filters: {
        learner_search?: string;
        source_cohort_id?: number;
        decision?: string;
        page?: number;
        page_size?: number;
      };
    }) => academicYearAPI.reviewTransitionLearners(destinationYearId, request, filters),
  });
  const executeMutation = useMutation({
    mutationFn: (request: AcademicYearTransitionRequest) =>
      academicYearAPI.executeTransition(destinationYearId, request),
    onSuccess: async (result) => {
      observedProgress.current.set(result.id, result.summary.COMPLETED);
      await qc.invalidateQueries({ queryKey: transitionResultsKey });
      if (result.status === 'COMPLETED') await refreshAffectedData();
    },
  });
  const resumeMutation = useMutation({
    mutationFn: (transitionId: number) =>
      academicYearAPI.resumeTransition(destinationYearId, transitionId),
    onSuccess: async (result) => {
      observedProgress.current.set(result.id, result.summary.COMPLETED);
      await qc.invalidateQueries({ queryKey: transitionResultsKey });
      if (result.status === 'COMPLETED') await refreshAffectedData();
    },
  });
  const previewPendingMutation = useMutation({
    mutationFn: (setupIds: number[]) =>
      academicYearAPI.previewPendingSubjectSetups(destinationYearId, setupIds),
  });
  const completePendingMutation = useMutation({
    mutationFn: (data: { setup_ids: number[]; preview_digest: string }) =>
      academicYearAPI.completePendingSubjectSetups(destinationYearId, data),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: transitionResultsKey }),
        qc.invalidateQueries({ queryKey: pendingSubjectSetupsKey }),
      ]);
      await refreshAffectedData();
    },
  });
  const cancelPendingMutation = useMutation({
    mutationFn: (data: { setup_ids: number[]; reason: string }) =>
      academicYearAPI.cancelPendingSubjectSetups(destinationYearId, data),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: transitionResultsKey }),
        qc.invalidateQueries({ queryKey: pendingSubjectSetupsKey }),
      ]);
      await refreshAffectedData();
    },
  });

  return {
    previewTransition: async (request: AcademicYearTransitionRequest) => {
      try {
        return await previewMutation.mutateAsync(request);
      } catch (error) {
        throw wrapApiMutationError(error, 'Failed to review academic-year transition');
      }
    },
    reviewLearners: async (
      request: AcademicYearTransitionRequest,
      filters: {
        learner_search?: string;
        source_cohort_id?: number;
        decision?: string;
        page?: number;
        page_size?: number;
      },
    ) => {
      try {
        return await learnerReviewMutation.mutateAsync({ request, filters });
      } catch (error) {
        throw wrapApiMutationError(error, 'Failed to load transition learner review');
      }
    },
    executeTransition: async (
      request: AcademicYearTransitionRequest,
    ): Promise<AcademicYearTransitionResult> => {
      try {
        return await executeMutation.mutateAsync(request);
      } catch (error) {
        throw wrapApiMutationError(error, 'Failed to prepare academic-year transition');
      }
    },
    resumeTransition: async (transitionId: number): Promise<AcademicYearTransitionResult> => {
      try {
        return await resumeMutation.mutateAsync(transitionId);
      } catch (error) {
        throw wrapApiMutationError(error, 'Failed to resume academic-year transition');
      }
    },
    previewPendingSubjectSetups: (setupIds: number[]) =>
      previewPendingMutation.mutateAsync(setupIds),
    completePendingSubjectSetups: (setupIds: number[], previewDigest: string) =>
      completePendingMutation.mutateAsync({
        setup_ids: setupIds,
        preview_digest: previewDigest,
      }),
    cancelPendingSubjectSetup: (setupId: number, reason: string) =>
      cancelPendingMutation.mutateAsync({ setup_ids: [setupId], reason }),
    pendingSubjectSetups: pendingSubjectSetupsQuery.data ?? null,
    reloadPendingSubjectSetups: pendingSubjectSetupsQuery.refetch,
    loadingPendingSubjectSetups: pendingSubjectSetupsQuery.isLoading,
    refreshingPendingSubjectSetups: pendingSubjectSetupsQuery.isFetching,
    completingPendingSubjectSetups: completePendingMutation.isPending,
    cancellingPendingSubjectSetup: cancelPendingMutation.isPending,
    existingTransitions: existingQuery.data?.results ?? [],
    loadingExistingTransitions: existingQuery.isLoading,
    existingTransitionsError: existingQuery.error ?? null,
    reloadExistingTransitions: existingQuery.refetch,
    reviewing: previewMutation.isPending,
    reviewingLearners: learnerReviewMutation.isPending,
    executing: executeMutation.isPending,
    resuming: resumeMutation.isPending,
  };
};

// ── useCurrentAcademicYear ────────────────────────────────────────────────

export const useCurrentAcademicYear = () => {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const query = useQuery<AcademicYear, ApiError>({
    queryKey: [...academicKeys.academicYears.current(organizationId), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => {
      const params: { organization?: number } = {};
      if (organizationId) params.organization = organizationId;
      return academicYearAPI.getCurrent(params);
    },
    staleTime: CURRENT_CONTEXT_STALE_TIME,
    retry: false,
  });

  return {
    currentYear: query.data ?? null,
    loading: query.isLoading,
    error: query.error
      ? resolveErrorMessage(query.error, 'Failed to fetch current academic year')
      : null,
    refetch: query.refetch,
  };
};

// ── useCurrentTerm ────────────────────────────────────────────────────────

export const useCurrentTerm = () => {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const query = useQuery<Term, ApiError>({
    queryKey: [...academicKeys.currentTerm.detail(organizationId), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => {
      const params: { organization?: number } = {};
      if (organizationId) params.organization = organizationId;
      return termAPI.getCurrent(params);
    },
    staleTime: CURRENT_CONTEXT_STALE_TIME,
    retry: false,
  });
  const noActiveTerm = Boolean(
    query.error?.response?.status === 404 && extractErrorCode(query.error) === 'no_active_term',
  );

  return {
    currentTerm: query.data ?? null,
    loading: query.isLoading,
    error:
      query.error && !noActiveTerm
        ? resolveErrorMessage(query.error, 'Failed to fetch current term')
        : null,
    noActiveTerm,
    refetch: query.refetch,
  };
};

// ── useTerms ──────────────────────────────────────────────────────────────

export const useTerms = (academicYearId?: number) => {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const qc = useQueryClient();
  const queryKey = [...academicKeys.terms.list(organizationId, academicYearId ?? null), user?.id, activeOperatingContext, workspaceGeneration];

  const query = useQuery<Term[], Error>({
    queryKey,
    queryFn: async () => {
      try {
        const params: Record<string, string> = {};
        if (organizationId) params.organization = String(organizationId);
        if (academicYearId) params.academic_year = String(academicYearId);
        const data = await termAPI.getAll(params);
        return Array.isArray(data) ? data : ((data as { results?: Term[] })?.results ?? []);
      } catch (err) {
        throw Object.assign(
          new Error(resolveErrorMessage(err as ApiError, 'Failed to fetch terms')),
          { cause: err },
        );
      }
    },
    staleTime: 60_000,
  });

  const invalidateTermDependents = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: academicKeys.currentContext.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.currentTerm.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.academicYears.current(organizationId) }),
      qc.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
  }, [organizationId, qc]);

  const fetchTerms = useCallback(async () => {
    try {
      const result = await query.refetch();
      return result.data ?? [];
    } catch (err) {
      void err;
      return [];
    }
  }, [query]);

  const createTerm = async (data: Partial<Term>) => {
    let newTerm: Term;
    try {
      newTerm = await termAPI.create(data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to create term');
    }
    qc.setQueryData<Term[]>(queryKey, (prev = []) =>
      [...prev, newTerm].sort((a, b) => a.sequence - b.sequence),
    );
    await runPostMutationRefresh(invalidateTermDependents);
    return newTerm;
  };

  const updateTerm = async (id: number, data: Partial<Term>) => {
    let updated: Term;
    try {
      updated = await termAPI.update(id, data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to update term');
    }
    qc.setQueryData<Term[]>(queryKey, (prev = []) => prev.map((t) => (t.id === id ? updated : t)));
    await runPostMutationRefresh(invalidateTermDependents);
    return updated;
  };

  const deleteTerm = async (id: number) => {
    try {
      await termAPI.delete(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to delete term');
    }
    qc.setQueryData<Term[]>(queryKey, (prev = []) => prev.filter((t) => t.id !== id));
    await runPostMutationRefresh(invalidateTermDependents);
  };

  const completeCalendarSetup = async (id: number) => {
    let updated: Term;
    try {
      updated = await termAPI.completeCalendarSetup(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to complete term calendar setup');
    }
    qc.setQueryData<Term[]>(queryKey, (prev = []) => prev.map((t) => (t.id === id ? updated : t)));
    await runPostMutationRefresh(invalidateTermDependents);
    return updated;
  };

  const reopenCalendarSetup = async (id: number) => {
    let updated: Term;
    try {
      updated = await termAPI.reopenCalendarSetup(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to reopen term calendar setup');
    }
    qc.setQueryData<Term[]>(queryKey, (prev = []) => prev.map((t) => (t.id === id ? updated : t)));
    await runPostMutationRefresh(invalidateTermDependents);
    return updated;
  };

  return {
    terms: query.data ?? [],
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: fetchTerms,
    createTerm,
    updateTerm,
    deleteTerm,
    completeCalendarSetup,
    reopenCalendarSetup,
  };
};

export const useTermCalendarEvents = (termId: number | null) => {
  const [events, setEvents] = useState<TermCalendarEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(termId));
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!termId) {
      setEvents([]);
      setLoading(false);
      setError(null);
      return [];
    }

    try {
      setLoading(true);
      const data = await termCalendarEventAPI.getAll({ term: termId });
      const nextEvents = Array.isArray(data)
        ? [...data].sort(
            (left, right) =>
              left.start_date.localeCompare(right.start_date) ||
              left.end_date.localeCompare(right.end_date) ||
              left.title.localeCompare(right.title),
          )
        : [];
      setEvents(nextEvents);
      setError(null);
      return nextEvents;
    } catch (err) {
      setEvents([]);
      setError(resolveErrorMessage(err as ApiError, 'Failed to load term calendar events'));
      return [];
    } finally {
      setLoading(false);
    }
  }, [termId]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const createEvent = async (data: Partial<TermCalendarEvent>) => {
    try {
      const created = await termCalendarEventAPI.create(data);
      setEvents((prev) =>
        [...prev, created].sort(
          (left, right) =>
            left.start_date.localeCompare(right.start_date) ||
            left.end_date.localeCompare(right.end_date) ||
            left.title.localeCompare(right.title),
        ),
      );
      return created;
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to create term calendar event');
    }
  };

  const updateEvent = async (id: number, data: Partial<TermCalendarEvent>) => {
    try {
      const updated = await termCalendarEventAPI.update(id, data);
      setEvents((prev) =>
        prev
          .map((event) => (event.id === id ? updated : event))
          .sort(
            (left, right) =>
              left.start_date.localeCompare(right.start_date) ||
              left.end_date.localeCompare(right.end_date) ||
              left.title.localeCompare(right.title),
          ),
      );
      return updated;
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to update term calendar event');
    }
  };

  const deleteEvent = async (id: number) => {
    try {
      await termCalendarEventAPI.delete(id);
      setEvents((prev) => prev.filter((event) => event.id !== id));
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to delete term calendar event');
    }
  };

  return {
    events,
    loading,
    error,
    refetch: fetchEvents,
    createEvent,
    updateEvent,
    deleteEvent,
  };
};

// ── useCurricula ──────────────────────────────────────────────────────────

export const useCurricula = (options: { enabled?: boolean; activeOnly?: boolean } = {}) => {
  const { organizationId } = useOrganizationContext();
  const qc = useQueryClient();
  const enabled = options.enabled ?? true;
  const activeOnly = options.activeOnly ?? false;
  const allCurriculaKey = [...academicKeys.curricula.list(organizationId), 'all'] as const;
  const activeCurriculaKey = [...academicKeys.curricula.list(organizationId), 'active'] as const;
  const query = useQuery<Curriculum[], Error>({
    queryKey: activeOnly ? activeCurriculaKey : allCurriculaKey,
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (organizationId) params.organization = String(organizationId);
      const data = activeOnly
        ? await curriculumAPI.getActive(params)
        : await curriculumAPI.getAll(params);
      return Array.isArray(data) ? data : ((data as { results?: Curriculum[] })?.results ?? []);
    },
    enabled,
    staleTime: STABLE_REFERENCE_STALE_TIME,
  });

  const invalidateCurriculumDependents = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: academicKeys.currentContext.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.academicYears.all }),
      qc.invalidateQueries({ queryKey: academicKeys.currentTerm.detail(organizationId) }),
      qc.invalidateQueries({ queryKey: academicKeys.subjects.all }),
      qc.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
  }, [organizationId, qc]);

  const createMutation = useMutation({
    mutationFn: async (data: Partial<Curriculum>) => {
      try {
        return await curriculumAPI.create(data);
      } catch (err) {
        throw wrapApiMutationError(err, 'Failed to create curriculum');
      }
    },
    onSuccess: (created) => {
      const add = (prev: Curriculum[] = []) =>
        prev.some((item) => item.id === created.id) ? prev : [...prev, created];
      qc.setQueryData<Curriculum[]>(allCurriculaKey, add);
      if (created.is_active) qc.setQueryData<Curriculum[]>(activeCurriculaKey, add);
      void runPostMutationRefresh(invalidateCurriculumDependents);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Curriculum> }) => {
      try {
        return await curriculumAPI.update(id, data);
      } catch (err) {
        throw wrapApiMutationError(err, 'Failed to update curriculum');
      }
    },
    onSuccess: (updated) => {
      const replace = (prev: Curriculum[] = []) =>
        prev.map((c) => (c.id === updated.id ? updated : c));
      qc.setQueryData<Curriculum[]>(allCurriculaKey, replace);
      qc.setQueryData<Curriculum[]>(activeCurriculaKey, (prev = []) =>
        replace(prev).filter((c) => c.is_active),
      );
      void runPostMutationRefresh(invalidateCurriculumDependents);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      try {
        await curriculumAPI.delete(id);
        return id;
      } catch (err) {
        throw wrapApiMutationError(err, 'Failed to delete curriculum');
      }
    },
    onSuccess: (deletedId) => {
      const remove = (prev: Curriculum[] = []) => prev.filter((c) => c.id !== deletedId);
      qc.setQueryData<Curriculum[]>(allCurriculaKey, remove);
      qc.setQueryData<Curriculum[]>(activeCurriculaKey, remove);
      void runPostMutationRefresh(invalidateCurriculumDependents);
    },
  });

  return {
    curricula: query.data ?? [],
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: async () => {
      await query.refetch();
    },
    createCurriculum: async (data: Partial<Curriculum>) => createMutation.mutateAsync(data),
    updateCurriculum: async (id: number, data: Partial<Curriculum>) =>
      updateMutation.mutateAsync({ id, data }),
    deleteCurriculum: async (id: number) => deleteMutation.mutateAsync(id),
  };
};

// ── useSubjects ───────────────────────────────────────────────────────────

export const useSubjects = (curriculumId?: number, options?: { enabled?: boolean }) => {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const qc = useQueryClient();
  const enabled = options?.enabled ?? true;
  const instructorAccess = useInstructorCohortAccess({ enabled });
  const subjectTeachingProjectionBoundary = useMemo(
    () => ({
      hasTeachingProjection: instructorAccess.hasTeachingProjection,
      hasManagementProjection: instructorAccess.hasManagementProjection,
    }),
    [instructorAccess.hasManagementProjection, instructorAccess.hasTeachingProjection],
  );
  const subjectIdsKey = instructorAccess.subjectIdsKey;
  const allowedSubjectIds = useMemo(() => toIdSet(subjectIdsKey), [subjectIdsKey]);

  const projectionKey = `${subjectIdsKey}:${subjectTeachingProjectionBoundary.hasTeachingProjection ? 'teaching' : 'no-teaching'}:${subjectTeachingProjectionBoundary.hasManagementProjection ? 'management' : 'no-management'}`;
  const queryKey = academicKeys.subjects.list(
    organizationId,
    user?.id ?? null,
    activeOperatingContext,
    workspaceGeneration,
    curriculumId ?? null,
    projectionKey,
  );
  const query = useQuery<Subject[], Error>({
    queryKey,
    queryFn: async () => {
      const params: Record<string, string> = { page_size: '1000' };
      if (curriculumId) params.curriculum = String(curriculumId);
      if (organizationId) params.organization = String(organizationId);
      const data = await subjectAPI.getAll(params);
      const allSubjects = Array.isArray(data)
        ? data
        : ((data as { results?: Subject[] })?.results ?? []);
      return filterByTeachingProjection(
        allSubjects,
        allowedSubjectIds,
        subjectTeachingProjectionBoundary,
      );
    },
    enabled,
    staleTime: STABLE_REFERENCE_STALE_TIME,
  });

  const invalidateSubjectDependents = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: academicKeys.subjects.all }),
      qc.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
  }, [qc]);

  const createSubject = async (data: Partial<Subject>) => {
    let newSubject: Subject;
    try {
      newSubject = await subjectAPI.create(data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to create subject');
    }
    qc.setQueryData<Subject[]>(queryKey, (prev = []) => [...prev, newSubject]);
    await runPostMutationRefresh(invalidateSubjectDependents);
    return newSubject;
  };

  const updateSubject = async (id: number, data: Partial<Subject>) => {
    let updated: Subject;
    try {
      updated = await subjectAPI.update(id, data);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to update subject');
    }
    qc.setQueryData<Subject[]>(queryKey, (prev = []) =>
      prev.map((s) => (s.id === id ? updated : s)),
    );
    await runPostMutationRefresh(invalidateSubjectDependents);
    return updated;
  };

  const deleteSubject = async (id: number) => {
    try {
      await subjectAPI.delete(id);
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to delete subject');
    }
    qc.setQueryData<Subject[]>(queryKey, (prev = []) => prev.filter((s) => s.id !== id));
    await runPostMutationRefresh(invalidateSubjectDependents);
  };

  return {
    subjects: query.data ?? [],
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: query.refetch,
    createSubject,
    updateSubject,
    deleteSubject,
  };
};

export const useLearnerSubjectOptions = (
  learnerId: number | null | undefined,
  options?: { enabled?: boolean },
) => {
  const enabled = Boolean(learnerId) && (options?.enabled ?? true);
  const [subjectOptions, setSubjectOptions] = useState<LearnerSubjectOption[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetchSubjectOptions = useCallback(async () => {
    if (!enabled || !learnerId) {
      setSubjectOptions([]);
      setLoading(false);
      setError(null);
      return;
    }
    try {
      setLoading(true);
      const data = await learnerSubjectOptionsAPI.getAll(learnerId);
      setSubjectOptions(data.results ?? []);
      setError(null);
    } catch (err) {
      setSubjectOptions([]);
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch learner subject options'));
    } finally {
      setLoading(false);
    }
  }, [enabled, learnerId]);

  useEffect(() => {
    void fetchSubjectOptions();
  }, [fetchSubjectOptions]);

  return {
    subjectOptions,
    loading,
    error,
    refetch: fetchSubjectOptions,
  };
};

export const useSubjectDetail = (subjectId: number | null) => {
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSubject = useCallback(async () => {
    if (!subjectId) {
      setSubject(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await subjectAPI.getById(subjectId);
      setSubject(data);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch subject details'));
      setSubject(null);
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    fetchSubject();
  }, [fetchSubject]);

  return { subject, loading, error, refetch: fetchSubject };
};

// ── useCohortSubjects ─────────────────────────────────────────────────────

export const useCohortSubjects = (cohortId?: number) => {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const enabled = typeof cohortId === 'number' && cohortId > 0;
  const query = useQuery<CohortSubject[], Error>({
    queryKey: [...academicKeys.cohorts.subjects(cohortId ?? null), activeOrg?.id, user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => {
      const data = await cohortSubjectAPI.getAll({ cohort: String(cohortId) });
      return Array.isArray(data) ? data : ((data as { results?: CohortSubject[] })?.results ?? []);
    },
    enabled,
    staleTime: 30_000,
  });

  return {
    cohortSubjects: query.data ?? [],
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: query.refetch,
  };
};

// ── useCohorts ────────────────────────────────────────────────────────────

export const useCohorts = (filters?: CohortFilters, options?: { enabled?: boolean }) => {
  const { organizationId } = useOrganizationContext();
  const { user, activeOperatingContext, workspaceGeneration } = useAuth();
  const qc = useQueryClient();
  const enabled = options?.enabled ?? true;
  const instructorAccess = useInstructorCohortAccess({ enabled });
  const resolvedFilters = { ...filters };
  const queryKey = [
    ...academicKeys.cohorts.all, 'list', organizationId, user?.id ?? null,
    activeOperatingContext, workspaceGeneration, resolvedFilters,
    instructorAccess.cohortIdsKey, instructorAccess.hasManagementProjection,
  ];
  const query = useQuery<Cohort[], Error>({
    queryKey,
    enabled: enabled && Boolean(organizationId) && (!instructorAccess.isLoading || instructorAccess.hasManagementProjection),
    queryFn: async () => {
      const data = await cohortAPI.getAll(resolvedFilters);
      const allCohorts = Array.isArray(data) ? data : (data as { results?: Cohort[] }).results ?? [];
      const allowedCohortIds = toIdSet(instructorAccess.cohortIdsKey);
      const cohortTeachingProjectionBoundary = {
        hasTeachingProjection: instructorAccess.hasTeachingProjection,
        hasManagementProjection: instructorAccess.hasManagementProjection,
      };
      return filterByTeachingProjection(allCohorts, allowedCohortIds, cohortTeachingProjectionBoundary);
    },
    staleTime: 30_000,
  });
  const setCohorts = (update: (previous: Cohort[]) => Cohort[]) => {
    qc.setQueryData<Cohort[]>(queryKey, (previous = []) => update(previous));
    void qc.invalidateQueries({ queryKey: academicKeys.cohorts.all });
  };
  const cohorts = query.data ?? [];
  const loading = query.isLoading || (enabled && instructorAccess.isLoading && !instructorAccess.hasManagementProjection);
  const error = query.error?.message ?? null;
  const fetchCohorts = async () => { await query.refetch(); };

  const createCohort = async (data: {
    curriculum: number;
    academic_year: number;
    level: string;
    stream?: string;
    subjects?: Array<{ subject_id: number; is_compulsory: boolean }>;
  }) => {
    try {
      const newCohort = await cohortAPI.create(data);
      setCohorts((prev) => [...prev, newCohort]);
      return newCohort;
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to create cohort');
    }
  };

  const updateCohort = async (
    id: number,
    data: Partial<Cohort> & {
      subjects?: Array<{ subject_id: number; is_compulsory: boolean }>;
    },
  ) => {
    try {
      const updated = await cohortAPI.update(id, data);
      setCohorts((prev) => prev.map((c) => (c.id === id ? updated : c)));
      return updated;
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to update cohort');
    }
  };

  const deleteCohort = async (id: number) => {
    try {
      await cohortAPI.delete(id);
      setCohorts((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      throw wrapApiMutationError(err, 'Failed to delete cohort');
    }
  };

  return {
    cohorts,
    loading,
    error,
    refetch: fetchCohorts,
    createCohort,
    updateCohort,
    deleteCohort,
  };
};
export const useCohort = (cohortId: number | null) => {
  const [cohort, setCohort] = useState<CohortDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cohortId) return;
    setLoading(true);
    cohortAPI
      .getById(cohortId)
      .then((data) => {
        setCohort(data);
        setError(null);
      })
      .catch((err) => setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohort')))
      .finally(() => setLoading(false));
  }, [cohortId]);

  return { cohort, loading, error };
};

// ── useCohortDetail ───────────────────────────────────────────────────────

export const useCohortDetail = (cohortId: number | null) => {
  const enabled = typeof cohortId === 'number' && cohortId > 0;
  const query = useQuery<CohortDetail, Error>({
    queryKey: academicKeys.cohorts.detail(cohortId),
    queryFn: async () => {
      if (!cohortId) {
        throw new Error('Cohort id is required');
      }

      return cohortAPI.getById(cohortId);
    },
    enabled,
    staleTime: 30_000,
  });

  return {
    cohort: query.data ?? null,
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refetch: query.refetch,
  };
};

// ── useAcademic (composite) ───────────────────────────────────────────────

export const useAcademic = () => {
  const curriculaState = useCurricula();
  const subjectsState = useSubjects();
  const academicYearsState = useAcademicYears();
  const currentYearState = useCurrentAcademicYear();
  const currentTermState = useCurrentTerm();

  return {
    curricula: curriculaState.curricula,
    subjects: subjectsState.subjects,
    academicYears: academicYearsState.academicYears,
    currentYear: currentYearState.currentYear,
    currentTerm: currentTermState.currentTerm,
    grades: [],
    loading:
      curriculaState.loading ||
      subjectsState.loading ||
      academicYearsState.loading ||
      currentYearState.loading ||
      currentTermState.loading,
    errors: {
      curricula: curriculaState.error,
      subjects: subjectsState.error,
      academicYears: academicYearsState.error,
      currentYear: currentYearState.error,
      currentTerm: currentTermState.error,
    },
  };
};
