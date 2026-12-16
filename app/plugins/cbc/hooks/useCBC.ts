// app/plugins/cbc/hooks/useCBC.ts
// React Query hooks for the CBC plugin.
// All server state is managed here — pages/components only call these hooks.

import type { AxiosError } from 'axios';
import { useInfiniteQuery,useQuery,useMutation,useQueryClient,type QueryClient } from '@tanstack/react-query';
import { cbcKeys } from '@/app/plugins/cbc/lib/queryKeys';
import { apiClient } from '@/app/core/api/client';
import { useAuth } from '@/app/context/AuthContext';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { isEvidenceEligible } from '@/app/plugins/cbc/lib/evidenceEligibility';
import {
strandAPI,
subStrandAPI,
learningOutcomeAPI,
evidenceAPI,
outcomeSessionAPI,
outcomeProgressAPI,
teachingAPI,
bulkEvidenceAPI,
rubricScaleAPI,
cbcCatalogAPI,
} from '@/app/plugins/cbc/api/cbc';
import type {
StrandFormData,
SubStrandFormData,
LearningOutcomeFormData,
EvidenceFormData,SessionLearner,
Strand,
SubStrand,
LearningOutcome,
StrandDetail,
TeachingSession,
EvidenceRecord,
BulkClassEvidenceData,
RubricScale,CBCProgressSummary,
StrandOutcomeDistribution,
OutcomeLearner,
OutcomeConfidence,
CBCCatalog
} from '@/app/plugins/cbc/types/cbc';
import { toArray } from '@/app/plugins/cbc/lib/apiHelpers';
import type { CbcCatalogueScopeParams } from '@/app/plugins/cbc/api/cbc';


interface CBCRequestDiagnostics {
  endpoint: string;
  url: string;
  params?: Record<string, number | string | null | undefined>;
  statusCode?: number;
  backendDetail?: string;
  backendMessage?: string;
  responseData?: unknown;
}

export interface CBCQueryError extends Error {
  response?: {
    status?: number;
    data?: unknown;
  };
  diagnostic?: CBCRequestDiagnostics;
}

function buildRequestUrl(endpoint: string, params?: Record<string, number | string | null | undefined>) {
  const baseURL = apiClient.defaults.baseURL ?? '';
  const normalizedBaseURL = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = new URL(`${normalizedBaseURL}${normalizedEndpoint}`, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url.toString();
}

function extractBackendMessage(responseData: unknown) {
  if (typeof responseData === 'string') {
    return {
      backendDetail: responseData,
      backendMessage: responseData,
    };
  }

  if (!responseData || typeof responseData !== 'object') return {};

  const payload = responseData as {
    detail?: string;
    message?: string;
    error?: string;
    non_field_errors?: string[];
  };

  return {
    backendDetail: payload.detail ?? payload.non_field_errors?.[0],
    backendMessage: payload.message ?? payload.error,
  };
}

function flattenErrorMessages(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) {
    return value.flatMap(item => flattenErrorMessages(item));
  }
  if (!value || typeof value !== 'object') return [];

  return Object.values(value).flatMap(item => flattenErrorMessages(item));
}

function isUnmarkedAttendanceBulkEvidenceError(error: unknown): boolean {
  const axiosError = error as AxiosError;

  if (axiosError.response?.status !== 400) {
    return false;
  }

  const messages = flattenErrorMessages(axiosError.response?.data)
    .map(message => message.toLowerCase());

  return messages.some(message => (
    message.includes('attendance') &&
    (
      message.includes('unmarked') ||
      message.includes('must be marked') ||
      message.includes('mark attendance')
    )
  ));
}

function decorateCBCQueryError(
  error: unknown,
  endpoint: string,
  params?: Record<string, number | string | null | undefined>
): CBCQueryError {
  const axiosError = error as AxiosError;
  const decorated = error instanceof Error ? error as CBCQueryError : new Error('CBC request failed') as CBCQueryError;
  const responseData = axiosError.response?.data;

  decorated.diagnostic = {
    endpoint,
    url: buildRequestUrl(endpoint, params),
    params,
    statusCode: axiosError.response?.status,
    ...extractBackendMessage(responseData),
    responseData,
  };

  return decorated;
}

async function runCBCQuery<T>(
  request: () => Promise<T>,
  endpoint: string,
  params?: Record<string, number | string | null | undefined>
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw decorateCBCQueryError(error, endpoint, params);
  }
}

function getEligibleSessionLearnerIds(
  queryClient: QueryClient,
  sessionId: number,
) {
  const learners = queryClient.getQueryData<SessionLearner[]>(
    cbcKeys.teachingSessions.learners(sessionId),
  ) ?? [];

  return learners
    .filter(learner => isEvidenceEligible(learner.attendance_status))
    .map(learner => learner.id);
}

// ============================================================================
// Structural — Strands
// ============================================================================

export const useStrands = (params?: CbcCatalogueScopeParams) =>
  useQuery<Strand[]>({
    queryKey: cbcKeys.strands.list(params),
    queryFn: async () => {
      try {
        const data = await strandAPI.getAll(params);
        return toArray(data);
      } catch (error) {
        const decorated = decorateCBCQueryError(error, '/cbc/strands/', params);
        console.error('[CBC Browser] strand fetch failed', {
          endpointUrl: decorated.diagnostic?.url ?? decorated.diagnostic?.endpoint ?? null,
          queryParams: decorated.diagnostic?.params ?? params ?? null,
          statusCode: decorated.diagnostic?.statusCode ?? null,
          backendDetail: decorated.diagnostic?.backendDetail ?? null,
          backendMessage: decorated.diagnostic?.backendMessage ?? null,
          responseData: decorated.diagnostic?.responseData ?? null,
          finalUseStrandsParams: params ?? null,
        });
        throw decorated;
      }
    },
    enabled: params !== undefined,
    staleTime: 5 * 60 * 1000,
  });

export const useStrandDetail = (id: number | null) =>
  useQuery({
    queryKey: cbcKeys.strands.detail(id!),
    queryFn: () => strandAPI.getById(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

export const useStrandsByCurriculum = (
  curriculumId: number | null,
  scope?: Omit<CbcCatalogueScopeParams, 'curriculum'>,
) =>
  useQuery<StrandDetail[]>({
    queryKey: cbcKeys.strands.byCurriculum(curriculumId!, scope),
    queryFn: () => strandAPI.getByCurriculum(curriculumId!, scope),
    enabled: !!curriculumId,
    staleTime: 5 * 60 * 1000,
  });



export const useCBCCatalog = () =>
  useQuery<CBCCatalog>({
    queryKey: cbcKeys.catalog.detail,
    queryFn: () => cbcCatalogAPI.getCatalog(),
    staleTime: 5 * 60 * 1000,
  });





export const useCreateStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: StrandFormData) => strandAPI.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: cbcKeys.strands.all }),
  });
};

export const useUpdateStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<StrandFormData> }) =>
      strandAPI.update(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: cbcKeys.strands.all });
      qc.invalidateQueries({ queryKey: cbcKeys.strands.detail(id) });
    },
  });
};

export const useDeleteStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => strandAPI.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: cbcKeys.strands.all }),
  });
};

// ============================================================================
// Structural — SubStrands
// ============================================================================

export const useSubStrands = (strandId?: number) =>
  useQuery<SubStrand[]>({
    queryKey: cbcKeys.subStrands.list(strandId),
    queryFn: async () => {
      const data = await subStrandAPI.getAll(strandId ? { strand: strandId } : undefined);
      return toArray(data);
    },
    enabled: !!strandId,
    staleTime: 5 * 60 * 1000,
  });

export const useSubStrandDetail = (id: number | null) =>
  useQuery({
    queryKey: cbcKeys.subStrands.detail(id!),
    queryFn: () => subStrandAPI.getById(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateSubStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: SubStrandFormData) => subStrandAPI.create(data),
    onSuccess: (_, { strand }) => {
      qc.invalidateQueries({ queryKey: cbcKeys.subStrands.list(strand) });
      qc.invalidateQueries({ queryKey: cbcKeys.strands.all });
    },
  });
};

export const useUpdateSubStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<SubStrandFormData> }) =>
      subStrandAPI.update(id, data),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: cbcKeys.subStrands.list(updated.strand) });
      qc.invalidateQueries({ queryKey: cbcKeys.subStrands.detail(updated.id) });
    },
  });
};

export const useDeleteSubStrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => subStrandAPI.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: cbcKeys.subStrands.all }),
  });
};

// ============================================================================
// Structural — Learning Outcomes
// ============================================================================

export const useLearningOutcomes = (params?: { sub_strand?: number; level?: string }) =>
  useQuery<LearningOutcome[]>({
    queryKey: cbcKeys.outcomes.list(params),
    queryFn: async () => {
      const data = await learningOutcomeAPI.getAll(params);
      return toArray(data);
    },
    enabled: !!params?.sub_strand,
    staleTime: 5 * 60 * 1000,
  });

export const useLearningOutcomeDetail = (id: number | null) =>
  useQuery<LearningOutcome>({
    queryKey: cbcKeys.outcomes.detail(id!),
    queryFn: () => runCBCQuery(
      () => learningOutcomeAPI.getById(id!),
      `/cbc/learning-outcomes/${id!}/`,
    ),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });



export const useCreateOutcome = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: LearningOutcomeFormData) => learningOutcomeAPI.create(data),
    onSuccess: (_, { sub_strand }) => {
      qc.invalidateQueries({ queryKey: cbcKeys.outcomes.list({ sub_strand }) });
      qc.invalidateQueries({ queryKey: cbcKeys.subStrands.all });
    },
  });
};

export const useUpdateOutcome = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<LearningOutcomeFormData> }) =>
      learningOutcomeAPI.update(id, data),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: cbcKeys.outcomes.list({ sub_strand: updated.sub_strand }) });
      qc.invalidateQueries({ queryKey: cbcKeys.outcomes.detail(updated.id) });
    },
  });
};

export const useDeleteOutcome = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => learningOutcomeAPI.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: cbcKeys.outcomes.all }),
  });
};


// Updated useEvidence


export const useEvidenceBySessionOutcome = (
  sessionId: number | null,
  learningOutcomeId: number | null,
) =>
  useQuery<EvidenceRecord[]>({
    queryKey: cbcKeys.evidence.bySessionOutcome(sessionId!, learningOutcomeId!),
    queryFn: () => runCBCQuery(
      () => evidenceAPI.getBySessionOutcome({
        sessionId: sessionId!,
        learningOutcomeId: learningOutcomeId!,
      }),
      '/cbc/evidence/by_session_outcome/',
      {
        session_id: sessionId!,
        learning_outcome_id: learningOutcomeId!,
      },
    ),
    enabled: sessionId !== null && learningOutcomeId !== null,
    staleTime: 2 * 60 * 1000,
  });

export function useSessionEvidenceRead(sessionId: number) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return useInfiniteQuery({
    queryKey: ['cbc', 'evidence', 'session-read', activeOrg?.id, user?.id, workspaceGeneration, sessionId],
    initialPageParam: '',
    queryFn: ({ pageParam, signal }) => evidenceAPI.getAll({ source_type: 'SESSION', source_id: sessionId }, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.next ?? undefined,
    enabled: Boolean(activeOrg?.id && user?.id && sessionId > 0),
    staleTime: 30_000,
  });
}





export const useCreateEvidence = (sessionId: number, learningOutcomeId: number) => {
  const qc = useQueryClient();
  const protectedEvidence = useProtectedCommand({
    domain: 'cbc-evidence',
    recordId: `${sessionId}:${learningOutcomeId}`,
    enabled: sessionId > 0 && learningOutcomeId > 0,
    validateContent: (content) => (
      content.source_id === sessionId && content.learning_outcome === learningOutcomeId
    ),
    execute: (content: EvidenceFormData & { operation_id: string; expected_revision: number }) => evidenceAPI.create(content),
  });
  const mutation = useMutation({
    mutationFn: (data: EvidenceFormData) => protectedEvidence.submit((operationId) => ({
      ...data, operation_id: operationId, expected_revision: 0,
    })),
    onSuccess: (created, variables) => {
      const isSessionEvidence =
        variables.source_type === 'SESSION' && sessionId > 0;

      if (isSessionEvidence) {
        qc.invalidateQueries({
          queryKey: cbcKeys.evidence.bySessionOutcome(
            sessionId,
            learningOutcomeId,
          ),
        });
        qc.invalidateQueries({
          queryKey: cbcKeys.outcomeSessions.bySession(sessionId),
        });
        qc.invalidateQueries({
          queryKey: cbcKeys.teachingSessions.summary(sessionId),
        });
        qc.invalidateQueries({
          queryKey: cbcKeys.teachingSessions.outcomes(sessionId),
        });
        qc.invalidateQueries({
          queryKey: cbcKeys.teachingSessions.learners(sessionId),
        });
      } else {
        qc.invalidateQueries({ queryKey: cbcKeys.evidence.all });
      }

      qc.invalidateQueries({
        queryKey: cbcKeys.evidence.studentProgress(created.student),
      });
      qc.invalidateQueries({
        queryKey: cbcKeys.evidence.studentConfidence(created.student),
      });
      qc.invalidateQueries({
        queryKey: cbcKeys.evidence.outcomeAchievement(created.learning_outcome),
      });
      qc.invalidateQueries({
        queryKey: cbcKeys.outcomeProgress.student(created.student),
      });
      qc.invalidateQueries({
        queryKey: cbcKeys.outcomeProgress.studentSummary(created.student),
      });
      qc.invalidateQueries({
        predicate: query => (
          Array.isArray(query.queryKey) &&
          query.queryKey[0] === 'cbc' &&
          query.queryKey[1] === 'outcome-progress' &&
          (query.queryKey[2] === 'distribution' || query.queryKey[2] === 'learners') &&
          query.queryKey[3] === created.learning_outcome
        ),
      });
    },
  });
  return {
    ...mutation,
    hasPendingOperation: protectedEvidence.hasPendingOperation,
    resolvePendingOperation: protectedEvidence.resolvePendingOperation,
  };
};

// ============================================================================
// OutcomeSessions
// ============================================================================

export const useOutcomeSessions = (sessionId: number | null) =>
  useQuery({
    queryKey: cbcKeys.outcomeSessions.bySession(sessionId!),
    queryFn: () => outcomeSessionAPI.bySession(sessionId!),
    enabled: !!sessionId,
    staleTime: 0,
  });



export const useMarkOutcomeCovered = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: number; notes?: string }) =>
      outcomeSessionAPI.markCovered(id, notes),
    onSuccess: (updated) => {
      qc.invalidateQueries({
        queryKey: cbcKeys.outcomeSessions.bySession(updated.session),
      });
    },
  });
};

export const useRemoveOutcomeLink = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number; sessionId: number }) => outcomeSessionAPI.delete(id),
    onSuccess: (_data, { sessionId }) => {
      qc.invalidateQueries({ queryKey: cbcKeys.outcomeSessions.bySession(sessionId) });
      qc.invalidateQueries({ queryKey: cbcKeys.teachingSessions.outcomes(sessionId) });
      qc.invalidateQueries({ queryKey: cbcKeys.teachingSessions.summary(sessionId) });
    },
  });
};

// ============================================================================
// OutcomeProgress
// ============================================================================

export const useOutcomeProgress = (studentId: number | null) =>
  useQuery({
    queryKey: cbcKeys.outcomeProgress.student(studentId!),
    queryFn: () => outcomeProgressAPI.getAll({ student: studentId! }),
    enabled: !!studentId,
    staleTime: 2 * 60 * 1000,
  });

export const useOutcomeProgressSummary = (studentId: number | null) =>
  useQuery({
    queryKey: cbcKeys.outcomeProgress.studentSummary(studentId!),
    queryFn: () => outcomeProgressAPI.studentSummary(studentId!),
    enabled: !!studentId,
    staleTime: 2 * 60 * 1000,
  });



export const useCBCProgressSummary = (params: {
  cohort_id: number | null;
  subject_id: number | null;
  cohort_subject_id?: number | null;
  cbc_cohort_subject_id?: number | null;
  instructor_id?: number | null;
  authority_mode: 'teaching' | 'supervision';
}) =>
  useQuery<CBCProgressSummary>({
    queryKey: cbcKeys.outcomeProgress.cbcSummary(params),
    queryFn: () =>
      outcomeProgressAPI.cbcProgressSummary({
        cohort_id: params.cohort_id!,
        subject_id: params.subject_id!,
        cohort_subject_id: params.cohort_subject_id ?? undefined,
        cbc_cohort_subject_id: params.cbc_cohort_subject_id ?? undefined,
        instructor_id: params.instructor_id ?? undefined,
        authority_mode: params.authority_mode,
      }),
    enabled: !!params.cohort_id && !!params.subject_id,
    staleTime: 2 * 60 * 1000,
  });



// ============================================================================
// Teaching Sessions
// ============================================================================



export const useTodaySessions = () =>
  useQuery<TeachingSession[]>({
    queryKey: cbcKeys.teachingSessions.today,
    queryFn: async () => {
      const data = await teachingAPI.getTodaySessions();
      return toArray(data);
    },
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });

export const useRecentSessions = (days = 7) =>
  useQuery<TeachingSession[]>({
    queryKey: cbcKeys.teachingSessions.recent(days),
    queryFn: async () => {
      const data = await teachingAPI.getRecentSessions(days);
      return toArray(data);
    },
    staleTime: 2 * 60 * 1000,
  });

export const useTeachingSession = (id: number | null) =>
  useQuery({
    queryKey: cbcKeys.teachingSessions.detail(id!),
    queryFn: () => runCBCQuery(
      () => teachingAPI.getSession(id!),
      `/cbc/teaching-sessions/${id!}/`,
    ),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

export const useSessionSummary = (id: number | null) =>
  useQuery({
    queryKey: cbcKeys.teachingSessions.summary(id!),
    queryFn: () => runCBCQuery(
      () => teachingAPI.getSessionSummary(id!),
      `/cbc/teaching-sessions/${id!}/summary/`,
    ),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });

export const useSessionLearners = (id: number | null) =>
  useQuery<SessionLearner[]>({
    queryKey: cbcKeys.teachingSessions.learners(id!),
    queryFn: () => runCBCQuery(
      () => teachingAPI.getSessionLearners(id!),
      `/cbc/teaching-sessions/${id!}/learners/`,
    ),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });

export const useSessionOutcomes = (id: number | null) =>
  useQuery({
    queryKey: cbcKeys.teachingSessions.outcomes(id!),
    queryFn: () => teachingAPI.getSessionOutcomes(id!),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });

export const useSessionRubricScale = (sessionId: number | null) =>
  useQuery<RubricScale>({
    queryKey: cbcKeys.rubricScale.forSession(sessionId!),
    queryFn: () => rubricScaleAPI.getForSession(sessionId!),
    enabled: !!sessionId,
    staleTime: 10 * 60 * 1000,
  });

export const useBulkCreateClassEvidence = (
  sessionId: number,
  learningOutcomeId: number,
  attendanceRevision: number,
) => {
  const queryClient = useQueryClient();
  const protectedEvidence = useProtectedCommand({
    domain: 'cbc-evidence',
    recordId: `class:${sessionId}:${learningOutcomeId}`,
    enabled: sessionId > 0 && learningOutcomeId > 0,
    validateContent: (content) => (
      content.session_id === sessionId
      && content.learning_outcome === learningOutcomeId
    ),
    execute: (content: BulkClassEvidenceData & { operation_id: string; expected_revision: number }) => bulkEvidenceAPI.createForClass(content),
  });
  const mutation = useMutation({
    mutationFn: async (data: BulkClassEvidenceData) => {
      try {
        return await protectedEvidence.submit((operationId) => ({
          ...data,
          operation_id: operationId,
          expected_revision: attendanceRevision,
        }));
      } catch (error) {
        if (isUnmarkedAttendanceBulkEvidenceError(error)) {
          throw new Error('Attendance must be marked before recording class evidence.');
        }

        throw error;
      }
    },
    onSuccess: (_data, variables) => {
      const eligibleLearnerIds = getEligibleSessionLearnerIds(
        queryClient,
        variables.session_id,
      );

      queryClient.invalidateQueries({
        queryKey: cbcKeys.evidence.bySessionOutcome(
          variables.session_id,
          variables.learning_outcome,
        ),
      });
      queryClient.invalidateQueries({
        queryKey: cbcKeys.outcomeSessions.bySession(variables.session_id),
      });
      queryClient.invalidateQueries({
        queryKey: cbcKeys.teachingSessions.summary(variables.session_id),
      });
      queryClient.invalidateQueries({
        queryKey: cbcKeys.teachingSessions.outcomes(variables.session_id),
      });
      queryClient.invalidateQueries({
        queryKey: cbcKeys.teachingSessions.learners(variables.session_id),
      });
      queryClient.invalidateQueries({
        queryKey: cbcKeys.evidence.outcomeAchievement(variables.learning_outcome),
      });
      queryClient.invalidateQueries({
        predicate: query => (
          Array.isArray(query.queryKey) &&
          query.queryKey[0] === 'cbc' &&
          query.queryKey[1] === 'outcome-progress' &&
          (query.queryKey[2] === 'distribution' || query.queryKey[2] === 'learners') &&
          query.queryKey[3] === variables.learning_outcome
        ),
      });

      eligibleLearnerIds.forEach(studentId => {
        queryClient.invalidateQueries({
          queryKey: cbcKeys.evidence.studentProgress(studentId),
        });
        queryClient.invalidateQueries({
          queryKey: cbcKeys.evidence.studentConfidence(studentId),
        });
        queryClient.invalidateQueries({
          queryKey: cbcKeys.outcomeProgress.student(studentId),
        });
        queryClient.invalidateQueries({
          queryKey: cbcKeys.outcomeProgress.studentSummary(studentId),
        });
      });
    },
  });
  return {
    ...mutation,
    hasPendingOperation: protectedEvidence.hasPendingOperation,
    resolvePendingOperation: protectedEvidence.resolvePendingOperation,
  };
};

export const useStrandOutcomeDistribution = (params: {
  strand_id: number | null;
  cohort_id: number | null;
  subject_id?: number | null;
}) =>
  useQuery<StrandOutcomeDistribution[]>({
    queryKey: cbcKeys.outcomeProgress.strandDistribution(
      params.strand_id!,
      params.cohort_id!,
      params.subject_id,
    ),
    queryFn: () =>
      outcomeProgressAPI.strandOutcomeDistribution({
        strand_id: params.strand_id!,
        cohort_id: params.cohort_id!,
        subject_id: params.subject_id ?? undefined,
      }),
    enabled: !!params.strand_id && !!params.cohort_id,
    staleTime: 2 * 60 * 1000,
  });

export const useOutcomeLearners = (params: {
  learning_outcome_id: number | null;
  cohort_id: number | null;
  subject_id?: number | null;
  levels?: string;
}) =>
  useQuery<OutcomeLearner[]>({
    queryKey: cbcKeys.outcomeProgress.outcomeLearners(
      params.learning_outcome_id!,
      params.cohort_id!,
      params.subject_id,
      params.levels,
    ),
    queryFn: () =>
      outcomeProgressAPI.outcomeLearners({
        learning_outcome_id: params.learning_outcome_id!,
        cohort_id: params.cohort_id!,
        subject_id: params.subject_id ?? undefined,
        levels: params.levels,
      }),
    enabled: !!params.learning_outcome_id && !!params.cohort_id,
    staleTime: 2 * 60 * 1000,
  });

export const useStudentConfidence = (studentId: number | null) =>
  useQuery<OutcomeConfidence[]>({
    queryKey: cbcKeys.evidence.studentConfidence(studentId!),
    queryFn: () => evidenceAPI.studentConfidence(studentId!),
    enabled: !!studentId,
    staleTime: 2 * 60 * 1000,
  });
