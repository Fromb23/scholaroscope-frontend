'use client';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { schemesAPI } from '@/app/core/api/schemes';
import { subscribeToLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { subscribeToSessionDataChanged } from '@/app/core/lib/sessionEvents';
import { getProductCapability } from '@/app/core/lib/productCapabilities';

export function useSchemeReviews(
  input?: { scheme: number; application: number; state: string; page: number; historical?: boolean },
  term?: number,
) {
  const { activeOrg, user, workspaceGeneration, activeOperatingContext, capabilities } = useAuth();
  const enabled = Boolean(
    activeOrg?.id &&
    user?.id &&
    capabilities.can_teach &&
    activeOperatingContext === 'MY_TEACHING' &&
    getProductCapability(capabilities, 'schemes')?.enabled !== false &&
    (!input || input.application),
  );
  const query = useQuery<
    | Awaited<ReturnType<typeof schemesAPI.getTermReview>>
    | Awaited<ReturnType<typeof schemesAPI.getTeacherSummary>>
  >({
    queryKey: [
      'scheme-review',
      activeOrg?.id,
      user?.id,
      workspaceGeneration,
      activeOperatingContext,
      input ?? null,
      term ?? null,
    ],
    queryFn: ({ signal }) =>
      input
        ? schemesAPI.getTermReview(input.scheme, input.application, input.state, input.page, signal, input.historical)
        : schemesAPI.getTeacherSummary(term, signal),
    enabled,
    refetchOnMount: 'always',
  });
  const { refetch } = query;
  useEffect(
    () =>
      enabled
        ? subscribeToLessonPlanDataChanged(() => {
            void refetch();
          })
        : undefined,
    [enabled, refetch],
  );
  useEffect(
    () =>
      enabled
        ? subscribeToSessionDataChanged(() => {
            void refetch();
          })
        : undefined,
    [enabled, refetch],
  );
  return query;
}
