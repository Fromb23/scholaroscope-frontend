import { useQuery } from '@tanstack/react-query';
import { cbcTeachingLoadAPI } from '@/app/plugins/cbc/api/cbc';
import type { MyCBCTeachingLoad } from '@/app/plugins/cbc/types/cbc';
import { useAuth } from '@/app/context/AuthContext';

export const useMyCBCTeachingLoad = () => {
    const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
    const { data, isLoading, error } = useQuery<MyCBCTeachingLoad>({
        queryKey: ['cbc', 'my-teaching-load', activeOrg?.id, user?.id, activeOperatingContext, workspaceGeneration],
        queryFn: () => cbcTeachingLoadAPI.myTeachingLoad(),
        staleTime: 0,
    });

    const subjectIds = data?.assignments.map(a => a.subject_id) ?? [];
    const cohortIds = data?.assignments.map(a => a.cohort_id) ?? [];
    return {
        role: data?.role ?? null,
        assignments: data?.assignments ?? [],
        subjectIds,
        cohortIds,
        isAdmin: false,
        totalAssigned: data?.total_assigned ?? 0,
        loading: isLoading,
        error,
    };
};
