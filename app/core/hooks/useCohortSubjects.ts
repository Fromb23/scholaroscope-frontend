import { useQuery } from '@tanstack/react-query';
import { cohortSubjectAPI } from '@/app/core/api/academic';
import { academicKeys } from '@/app/core/lib/queryKeys';
import { useAuth } from '@/app/context/AuthContext';
import type { CohortSubject } from '@/app/core/types/academic';

export interface CohortSubjectExtended extends CohortSubject {
  academic_year?: number;
  is_current_year?: boolean;
}

function useSubjectScopeKey() {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return [activeOrg?.id ?? null, user?.id ?? null, activeOperatingContext, workspaceGeneration];
}

async function loadSubjects(params: Parameters<typeof cohortSubjectAPI.getAll>[0]) {
  const data = await cohortSubjectAPI.getAll(params);
  return Array.isArray(data) ? data as CohortSubjectExtended[]
    : (data as { results?: CohortSubjectExtended[] }).results ?? [];
}

export function useCohortSubjects(academicYearId?: number) {
  const identity = useSubjectScopeKey();
  const query = useQuery({
    queryKey: [...academicKeys.cohortSubjects.all, ...identity, { academic_year: academicYearId }],
    queryFn: () => loadSubjects(academicYearId ? { academic_year: academicYearId } : {}),
    enabled: Boolean(identity[0]),
    staleTime: 30_000,
  });
  return { cohortSubjects: query.data ?? [], loading: query.isLoading, error: query.error?.message ?? null };
}

export function useCohortSubjectsByCohort(cohortId?: number | null) {
  const identity = useSubjectScopeKey();
  const query = useQuery({
    queryKey: [...academicKeys.cohorts.subjects(cohortId ?? null), ...identity],
    queryFn: () => loadSubjects({ cohort: cohortId! }),
    enabled: Boolean(identity[0] && cohortId),
    staleTime: 30_000,
  });
  return { subjects: query.data ?? [], loading: query.isLoading,
    error: query.error?.message ?? null, refetch: query.refetch };
}

export function useCohortSubjectsByCohorts(cohortIds?: number[] | null) {
  const identity = useSubjectScopeKey();
  const ids = [...new Set(cohortIds ?? [])].sort((a, b) => a - b);
  const query = useQuery({
    queryKey: [...academicKeys.cohortSubjects.all, ...identity, { cohorts: ids }],
    queryFn: async () => {
      const rows = (await Promise.all(ids.map(cohort => loadSubjects({ cohort })))).flat();
      return [...new Map(rows.map(row => [row.id, row])).values()];
    },
    enabled: Boolean(identity[0] && ids.length),
    staleTime: 30_000,
  });
  return { subjects: query.data ?? [], loading: query.isLoading };
}
