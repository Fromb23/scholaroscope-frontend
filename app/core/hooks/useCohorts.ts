// ============================================================================
// app/hooks/useCohorts.ts - Cohorts Data Hooks
// ============================================================================

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import type { OperationalScope } from '@/app/core/lib/academicScope';
import { cohortsAPI,Cohort } from '../api/cohorts';
import { CohortSubject } from '../types/academic';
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
