// ============================================================================
// app/core/hooks/useSessions.ts
//
// Owns all session server state and mutations.
// No API calls outside this file. No any. No business logic in pages.
// ============================================================================

import { useState,useEffect,useCallback,useMemo,useRef } from 'react';
import {
sessionAPI,
attendanceAPI,
sessionCohortAPI,
SessionQueryParams,SessionReadAuthorityMode,
SupervisionHierarchyQuery
} from '@/app/core/api/sessions';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import type { RecordLessonReflectionPayload } from '@/app/core/types/session';
import {
emitSessionDataChanged,
subscribeToSessionDataChanged,
} from '@/app/core/lib/sessionEvents';
import { withOperationalScope } from '@/app/core/lib/academicScope';
import {
AvailableSessionCohortSubject,
AvailableSessionCohortSubjectsResponse,
Session,
SessionDetail,
AttendanceRecord,
BulkAttendanceData,
BulkAttendanceResponse,
ConfirmTaughtOutcomesPayload,
SessionClosureState,
SessionAssignmentDraftResponse,
SessionCohort,
SessionFormData,
PaginationState,
RescheduleSessionPayload,
StudentAttendanceHistory
} from '@/app/core/types/session';
import { ApiError,resolveErrorMessage } from '@/app/core/types/errors';
import { useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '@/app/core/lib/queryKeys';

export { sessionAPI };
export type { SupervisionHierarchyQuery };


// ── Helper — unwrap paginated or flat response ────────────────────────────


function mergeUniqueSessionCohorts(...collections: SessionCohort[][]): SessionCohort[] {
  const cohorts = new Map<number, SessionCohort>();

  collections.flat().forEach((cohort) => {
    if (!cohorts.has(cohort.id)) {
      cohorts.set(cohort.id, cohort);
    }
  });

  return Array.from(cohorts.values());
}

// ── useSessions ───────────────────────────────────────────────────────────

interface SessionSupervisionOptions {
  enabled: boolean;
  instructorId?: number;
}

export const useSessions = (
  params?: SessionQueryParams,
  supervision?: SessionSupervisionOptions,
  options: { enabled?: boolean } = {},
) => {
  const queryClient = useQueryClient();
  const enabled = options.enabled ?? true;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const fetchSequence = useRef(0);
  const sessionFilters = useMemo(
    () => withOperationalScope({
      scope: params?.scope,
      term: params?.term,
      cohort_subject: params?.cohort_subject,
      cohort_subject__cohort: params?.cohort_subject__cohort,
      cohort_subject__subject: params?.cohort_subject__subject,
      session_type: params?.session_type,
      session_date: params?.session_date,
      authority_mode: 'teaching' as const,
    }),
    [
      params?.scope,
      params?.term,
      params?.cohort_subject,
      params?.cohort_subject__cohort,
      params?.cohort_subject__subject,
      params?.session_type,
      params?.session_date,
    ],
  );
  const fetchSessions = useCallback(async (signal?: AbortSignal) => {
    const requestId = fetchSequence.current + 1;
    fetchSequence.current = requestId;
    const isCurrentRequest = () => fetchSequence.current === requestId && !signal?.aborted;

    if (!enabled) {
      setSessions([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const data = supervision?.enabled
        ? await sessionAPI.getSupervisedComplete({
          ...sessionFilters,
          authority_mode: 'supervision',
          instructor_id: supervision.instructorId,
        }, { signal })
        : await sessionAPI.getAllComplete(sessionFilters, { signal });
      if (!isCurrentRequest()) {
        return;
      }
      setSessions(data);
      setError(null);
    } catch (err) {
      if (!isCurrentRequest()) {
        return;
      }
      setError(resolveErrorMessage(err as ApiError, 'Unable to load sessions right now.'));
      setSessions([]);
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, [enabled, sessionFilters, supervision?.enabled, supervision?.instructorId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchSessions(controller.signal);
    return () => controller.abort();
  }, [fetchSessions]);

  useEffect(() => {
    return subscribeToSessionDataChanged(() => {
      void fetchSessions();
    });
  }, [fetchSessions]);

  const createSession = async (data: SessionFormData): Promise<Session> => {
    const newSession = await sessionAPI.create(data);
    setSessions(prev => [newSession, ...prev]);
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return newSession;
  };

  const updateSession = async (id: number, data: Partial<Session>): Promise<Session> => {
    const updated = await sessionAPI.update(id, data);
    setSessions(prev => prev.map(s => s.id === id ? updated : s));
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const deleteSession = async (id: number): Promise<void> => {
    await sessionAPI.delete(id);
    setSessions(prev => prev.filter(s => s.id !== id));
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  };

  return {
    sessions,
    loading,
    error,
    refetch: fetchSessions,
    createSession,
    updateSession,
    deleteSession,
  };
};

// ── useTodaySessions ──────────────────────────────────────────────────────

export const useTodaySessions = (options: { enabled?: boolean } = {}) => {
  const enabled = options.enabled ?? true;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const fetchTodaySessions = useCallback(async () => {
    if (!enabled) {
      setSessions([]);
      setLoading(false);
      setError(null);
      return;
    }
    try {
      setLoading(true);
      const data = await sessionAPI.getToday();
      setSessions(data);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, "Failed to fetch today's sessions"));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    fetchTodaySessions();
  }, [fetchTodaySessions]);

  useEffect(() => {
    return subscribeToSessionDataChanged(() => {
      void fetchTodaySessions();
    });
  }, [fetchTodaySessions]);

  return { sessions, loading, error, refetch: fetchTodaySessions };
};

// ── useSessionDetail ──────────────────────────────────────────────────────

export const useSessionDetail = (
  sessionId: number | null,
  options?: {
    workspaceScope?: string;
    includeOperationalData?: boolean;
    authorityMode?: SessionReadAuthorityMode;
  },
) => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [closureState, setClosureState] = useState<SessionClosureState | null>(null);
  const [pagination, setPagination] = useState<PaginationState>({
    currentPage: 1, pageSize: 0, totalItems: 0, totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const authorityMode = options?.authorityMode;

  const workspaceScope = options?.workspaceScope ?? '';
  const remoteStateKey = `${workspaceScope}:${sessionId}:${authorityMode}`;
  const remoteStateKeyRef = useRef(remoteStateKey);
  remoteStateKeyRef.current = remoteStateKey;
  useEffect(() => {
    setSession(null);
    setAttendanceRecords([]);
    setClosureState(null);
    setError(null);
    setErrorStatus(null);
    setLoading(true);
  }, [remoteStateKey]);

  const applySessionDetail = useCallback((data: SessionDetail) => {
    if (remoteStateKeyRef.current !== remoteStateKey) return;
    const records = data.attendance_records ?? [];
    setSession(data);
    setAttendanceRecords(records);
    setClosureState(data.closure_state ?? null);
    setPagination({
      currentPage: 1,
      pageSize: records.length,
      totalItems: records.length,
      totalPages: 1,
    });
  }, [remoteStateKey]);

  const fetchSession = useCallback(async (): Promise<SessionDetail | null> => {
    if (!sessionId) { setLoading(false); return null; }

    const requestKey = remoteStateKey;
    try {
      setLoading(true);

      const sessionData = await sessionAPI.getById(sessionId, authorityMode);

      // Operational fields are absent from the learner contract. Empty/default
      // values keep the shared component stable without reconstructing class data.
      const normalized = {
        linked_cohorts: [],
        planned_outcomes: [],
        taught_outcomes: [],
        attendance_count: {
          total: 0,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          sick: 0,
          unmarked: 0,
        },
        schedule_state: 'UNKNOWN',
        is_current_year: true,
        ...sessionData,
        closure_state: 'closure_state' in sessionData
          ? sessionData.closure_state
          : null,
      } as SessionDetail;
      if (remoteStateKeyRef.current !== requestKey) return null;
      applySessionDetail(normalized);
      setError(null);
      setErrorStatus(null);
      return normalized;
    } catch (err) {
      if (remoteStateKeyRef.current !== requestKey) return null;
      const apiError = err as ApiError;
      setSession(null);
      setAttendanceRecords([]);
      setClosureState(null);
      setError(resolveErrorMessage(apiError, 'Failed to fetch session details'));
      setErrorStatus(typeof apiError.response?.status === 'number' ? apiError.response.status : null);
      return null;
    } finally {
      if (remoteStateKeyRef.current === requestKey) setLoading(false);
    }
  }, [applySessionDetail, authorityMode, sessionId, remoteStateKey]);

  useEffect(() => { fetchSession(); }, [fetchSession]);

  const markAttendance = async (data: BulkAttendanceData): Promise<BulkAttendanceResponse | null> => {
    if (!sessionId) return null;
    const response = await sessionAPI.markAttendance(sessionId, data);
    if (response.mutation.response_is_current) {
      applySessionDetail(response.session);
    } else {
      await fetchSession();
    }
    emitSessionDataChanged({
      reason: 'attendance_updated',
      sessionId,
    });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all }).catch(() => {
      console.warn('Attendance was saved, but dependent dashboard data could not be refreshed.');
    });
    return response;
  };

  const reseedAttendance = async (): Promise<void> => {
    if (!sessionId) return;
    await sessionAPI.reseedAttendance(sessionId);
    await fetchSession();
    emitSessionDataChanged({
      reason: 'attendance_updated',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  };

  const startSession = async (): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const updated = await sessionAPI.start(sessionId);
    applySessionDetail(updated);
    emitSessionDataChanged({
      reason: 'session_started',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const completeSession = async (): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const updated = await sessionAPI.complete(sessionId);
    applySessionDetail(updated);
    emitSessionDataChanged({
      reason: 'session_completed',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const cancelSession = async (): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const updated = await sessionAPI.cancel(sessionId);
    applySessionDetail(updated);
    emitSessionDataChanged({
      reason: 'session_cancelled',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const rescheduleSession = async (
    data: RescheduleSessionPayload,
  ): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const updated = await sessionAPI.reschedule(sessionId, data);
    applySessionDetail(updated);
    emitSessionDataChanged({
      reason: 'session_rescheduled',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const confirmTaughtOutcomes = async (
    data: ConfirmTaughtOutcomesPayload,
  ): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const updated = await sessionAPI.confirmTaughtOutcomes(sessionId, data);
    applySessionDetail(updated);
    emitSessionDataChanged({
      reason: 'taught_outcomes_confirmed',
      sessionId,
    });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const recordDelivery = async (data: import('@/app/core/types/session').RecordSessionDeliveryPayload): Promise<SessionDetail | null> => {
    if (!sessionId) return null;
    const requestKey = remoteStateKey;
    const updated = await sessionAPI.recordDelivery(sessionId, data).catch((error: unknown) => {
      if (remoteStateKeyRef.current !== requestKey) return null;
      throw error;
    });
    if (!updated || remoteStateKeyRef.current !== requestKey) return null;
    applySessionDetail(updated);
    emitSessionDataChanged({ reason: 'delivery_recorded', sessionId });
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const createAssignmentFromLesson = async (): Promise<SessionAssignmentDraftResponse> => {
    if (!sessionId) {
      throw new Error('Session not found.');
    }

    return sessionAPI.createAssignmentFromLesson(sessionId);
  };

  return {
    session, attendanceRecords, pagination,
    closureState,
    loading, error, errorStatus,
    refetch: () => fetchSession(),
    markAttendance,
    reseedAttendance,
    completeSession,
    cancelSession,
    rescheduleSession,
    startSession,
    confirmTaughtOutcomes,
    recordDelivery,
    createAssignmentFromLesson,
  };
};

// ── useCohortSessions ─────────────────────────────────────────────────────



// ── useCohortSubjects ─────────────────────────────────────────────────────





// ── useAttendance ─────────────────────────────────────────────────────────



// ── useStudentAttendanceHistory ───────────────────────────────────────────


export const useStudentAttendanceHistory = (
  studentId: number | null,
  cohortId?: number,
  subjectId?: number,
  startDate?: string,
  endDate?: string
) => {
  const [data, setData] = useState<StudentAttendanceHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!studentId) { setLoading(false); return; }
    try {
      setLoading(true);
      const result = await attendanceAPI.getStudentHistory(studentId, {
        cohort_id: cohortId,
        subject_id: subjectId,
        start_date: startDate,
        end_date: endDate,
      });
      setData(result as StudentAttendanceHistory);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch attendance history'));
    } finally {
      setLoading(false);
    }
  }, [cohortId, endDate, startDate, studentId, subjectId]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  return { data, loading, error, refetch: fetchHistory };
};

// ── useCohortAttendanceSummary ───────────────────────────────────────────


// ── useSessionCohorts ─────────────────────────────────────────────────────

export const useSessionCohorts = (
  sessionId: number | null,
  enabled = true,
  authorityMode?: SessionReadAuthorityMode,
) => {
  const [linkedCohorts, setLinkedCohorts] = useState<SessionCohort[]>([]);
  const [activeCohorts, setActiveCohorts] = useState<SessionCohort[]>([]);
  const [historicalCohorts, setHistoricalCohorts] = useState<SessionCohort[]>([]);
  const [totalLearners, setTotalLearners] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLinkedCohorts = useCallback(async () => {
    if (!sessionId || !enabled) {
      setLinkedCohorts([]);
      setActiveCohorts([]);
      setHistoricalCohorts([]);
      setTotalLearners(0);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await sessionCohortAPI.getLinkedCohorts(sessionId, authorityMode);
      const fallbackCohorts = data.cohorts ?? [];
      const activeItems = data.active_cohorts ?? fallbackCohorts.filter((cohort) => cohort.is_active !== false);
      const historicalItems = data.historical_cohorts ?? fallbackCohorts.filter((cohort) => cohort.is_active === false);
      const allItems = fallbackCohorts.length > 0
        ? fallbackCohorts
        : mergeUniqueSessionCohorts(activeItems, historicalItems);

      setLinkedCohorts(allItems);
      setTotalLearners(data.total_participating_learners ?? data.total_learners ?? 0);
      setActiveCohorts(activeItems);
      setHistoricalCohorts(historicalItems);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch linked cohorts'));
    } finally {
      setLoading(false);
    }
  }, [authorityMode, enabled, sessionId]);

  useEffect(() => { fetchLinkedCohorts(); }, [fetchLinkedCohorts]);

  const linkCohortSubject = async (cohortSubjectId: number): Promise<void> => {
    if (!sessionId) return;
    await sessionCohortAPI.linkCohort(sessionId, { cohort_subject_id: cohortSubjectId });
    await fetchLinkedCohorts();
    emitSessionDataChanged({
      reason: 'participation_updated',
      sessionId,
    });
  };

  const unlinkCohort = async (cohortId: number): Promise<void> => {
    if (!sessionId) return;
    await sessionCohortAPI.unlinkCohort(sessionId, cohortId);
    await fetchLinkedCohorts();
    emitSessionDataChanged({
      reason: 'participation_updated',
      sessionId,
    });
  };

  return {
    linkedCohorts, activeCohorts, historicalCohorts,
    totalLearners, loading, error,
    refetch: fetchLinkedCohorts,
    linkCohortSubject, unlinkCohort,
  };
};

export const useAvailableSessionCohortSubjects = (
  sessionId: number | null,
  enabled = true
) => {
  const [data, setData] = useState<AvailableSessionCohortSubjectsResponse | null>(null);
  const [cohortSubjects, setCohortSubjects] = useState<AvailableSessionCohortSubject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAvailableCohortSubjects = useCallback(async () => {
    if (!sessionId || !enabled) {
      setData(null);
      setCohortSubjects([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const result = await sessionCohortAPI.getAvailableCohortSubjects(sessionId);
      setData(result);
      setCohortSubjects(result.results ?? []);
      setError(null);
    } catch (err) {
      setData(null);
      setCohortSubjects([]);
      setError(
        resolveErrorMessage(err as ApiError, 'Failed to fetch available cohort subjects')
      );
    } finally {
      setLoading(false);
    }
  }, [enabled, sessionId]);

  useEffect(() => {
    fetchAvailableCohortSubjects();
  }, [fetchAvailableCohortSubjects]);

  return {
    data,
    cohortSubjects,
    loading,
    error,
    refetch: fetchAvailableCohortSubjects,
  };
};


export function useLessonReflectionCommand(sessionId: number) {
  return useProtectedCommand({
    domain: 'lesson-reflection',
    recordId: sessionId,
    execute: (content: RecordLessonReflectionPayload) => sessionAPI.recordReflection(sessionId, content),
  });
}
