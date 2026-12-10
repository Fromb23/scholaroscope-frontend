'use client';

import { useQuery } from '@tanstack/react-query';

import { academicTodayModeAPI } from '@/app/core/api/academic';
import { academicKeys } from '@/app/core/lib/queryKeys';
import type { AcademicTodayMode } from '@/app/core/types/academic';
import { useOrganizationContext } from '@/app/context/OrganizationContext';
import { useAuth } from '@/app/context/AuthContext';

export function useAcademicTodayMode(options?: { enabled?: boolean }) {
    const { organizationId } = useOrganizationContext();
    const { user, activeOperatingContext, workspaceGeneration } = useAuth();

    return useQuery<AcademicTodayMode, Error>({
        queryKey: [...academicKeys.todayMode.detail(organizationId), user?.id, activeOperatingContext, workspaceGeneration],
        queryFn: () => academicTodayModeAPI.getTodayMode(),
        enabled: options?.enabled ?? true,
        staleTime: 0,
        refetchOnMount: 'always',
    });
}
