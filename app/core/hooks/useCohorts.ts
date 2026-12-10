// ============================================================================
// app/hooks/useCohorts.ts - Cohorts Data Hooks
// ============================================================================

import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import type { OperationalScope } from '@/app/core/lib/academicScope';
import { cohortsAPI, Cohort, CohortDetail, CohortStats } from '../api/cohorts';
import { CohortSubject } from '../types/academic';
import { StudentDetail } from '../types/student';
import { ApiError, resolveErrorMessage } from '../types/errors';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { filterByTeachingProjection } from '@/app/core/lib/teachingProjectionBoundary';

function toIdSet(idsKey: string): Set<number> {
  if (!idsKey) return new Set<number>();
  return new Set(
    idsKey
      .split(',')
      .map(value => Number(value))
      .filter(value => Number.isFinite(value))
  );
}

export function useCohorts(filters?: {
  curriculum?: number;
  academic_year?: number;
  level?: string;
  is_active?: boolean;
  search?: string;
  scope?: OperationalScope;
  term?: number;
}, options?: { enabled?: boolean }) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const enabled = options?.enabled ?? true;
  const access = useInstructorCohortAccess({ enabled });
  const query = useQuery<Cohort[], Error>({
    queryKey: ['academic', 'cohorts', 'list', activeOrg?.id, user?.id,
      activeOperatingContext, workspaceGeneration, filters ?? {}, access.cohortIdsKey,
      access.hasManagementProjection],
    enabled: enabled && Boolean(activeOrg) && (!access.isLoading || access.hasManagementProjection),
    queryFn: async () => {
      const data = await cohortsAPI.getCohorts(filters);
      const allCohorts = Array.isArray(data) ? data : data.results ?? [];
      const allowedCohortIds = toIdSet(access.cohortIdsKey);
      const cohortTeachingProjectionBoundary = {
        hasTeachingProjection: access.hasTeachingProjection,
        hasManagementProjection: access.hasManagementProjection,
      };
      return filterByTeachingProjection(allCohorts, allowedCohortIds, cohortTeachingProjectionBoundary);
    },
    staleTime: 30_000,
  });
  return { cohorts: query.data ?? [], loading: query.isLoading || (enabled && access.isLoading && !access.hasManagementProjection),
    error: query.error?.message ?? null, reload: query.refetch };
}

export function useCohort(id: number) {
  const [cohort, setCohort] = useState<CohortDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCohort = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getCohort(id);
      setCohort(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohort'));
      setCohort(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      void loadCohort();
    }
  }, [id, loadCohort]);

  return { cohort, loading, error, reload: loadCohort };
}

export function useActiveCohorts() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCohorts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getActiveCohorts();
      setCohorts(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch active cohorts'));
      setCohorts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCohorts();
  }, [loadCohorts]);

  return { cohorts, loading, error, reload: loadCohorts };
}

export function useCohortsByCurriculum(curriculumId?: number) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCohorts = useCallback(async () => {
    if (!curriculumId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getCohortsByCurriculum(curriculumId);
      setCohorts(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohorts by curriculum'));
      setCohorts([]);
    } finally {
      setLoading(false);
    }
  }, [curriculumId]);

  useEffect(() => {
    if (curriculumId) {
      void loadCohorts();
    }
  }, [curriculumId, loadCohorts]);

  return { cohorts, loading, error, reload: loadCohorts };
}

export function useCohortsByAcademicYear(academicYearId?: number) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCohorts = useCallback(async () => {
    if (!academicYearId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getCohortsByAcademicYear(academicYearId);
      setCohorts(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohorts by academic year'));
      setCohorts([]);
    } finally {
      setLoading(false);
    }
  }, [academicYearId]);

  useEffect(() => {
    if (academicYearId) {
      void loadCohorts();
    }
  }, [academicYearId, loadCohorts]);

  return { cohorts, loading, error, reload: loadCohorts };
}

export function useCohortStats() {
  const [stats, setStats] = useState<CohortStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getStatistics();
      setStats(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohort stats'));
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return { stats, loading, error, reload: loadStats };
}

export function useCohortStudents(cohortId?: number) {
  const [students, setStudents] = useState<StudentDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    if (!cohortId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await cohortsAPI.getCohortStudents(cohortId);
      setStudents(data);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch cohort students'));
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  useEffect(() => {
    if (cohortId) {
      void loadStudents();
    }
  }, [cohortId, loadStudents]);

  return { students, loading, error, reload: loadStudents };
}

export function useCohortSubjects(cohortId?: number) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const query = useQuery<CohortSubject[], Error>({
    queryKey: ['academic', 'cohorts', 'subjects', cohortId, activeOrg?.id, user?.id,
      activeOperatingContext, workspaceGeneration],
    enabled: Boolean(activeOrg && cohortId),
    queryFn: async () => {
      const data = await cohortsAPI.getCohortSubjects(cohortId!);
      return Array.isArray(data) ? data : (data as { results?: CohortSubject[] }).results ?? [];
    },
    staleTime: 30_000,
  });
  return { subjects: query.data ?? [], loading: query.isLoading,
    error: query.error?.message ?? null, reload: query.refetch };
}
