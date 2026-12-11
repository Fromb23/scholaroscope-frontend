import { useQuery } from '@tanstack/react-query';

import { subscriptionAPI } from '@/app/core/api/subscriptions';
import { useOrganizationContext } from '@/app/context/OrganizationContext';

const subscriptionKeys = {
  summary: (organizationId?: number | null) => ['subscriptions', 'summary', organizationId ?? 'current'] as const,
  periods: (organizationId?: number | null) => ['subscriptions', 'periods', organizationId ?? 'current'] as const,
  plans: ['subscriptions', 'plans'] as const,
  premiumPrices: ['subscriptions', 'premium-prices'] as const,
};


export function useWorkspaceSubscriptionSummary(
  organizationId?: number | null,
  options: { enabled?: boolean } = {}
) {
  const { organizationId: scopedOrganizationId } = useOrganizationContext();
  const resolvedOrganizationId = organizationId ?? scopedOrganizationId;
  const enabled = options.enabled ?? true;
  return useQuery({
    queryKey: subscriptionKeys.summary(resolvedOrganizationId),
    queryFn: () => subscriptionAPI.getWorkspaceSummary(resolvedOrganizationId),
    enabled,
  });
}
