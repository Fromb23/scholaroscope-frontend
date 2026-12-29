import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { resolveTeachingError } from '@/app/core/errors';

export function useTPRead<T>(identity: readonly unknown[], load: () => Promise<T>, enabled = true) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const query = useQuery({
    queryKey: ['teaching-practice', activeOrg?.id, user?.id, workspaceGeneration, ...identity],
    queryFn: load,
    enabled: Boolean(enabled && activeOrg?.id && user?.id),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  return {
    data: query.isError ? undefined : query.data,
    error: query.isError
      ? resolveTeachingError(query.error, {
          action: 'load',
          entityLabel: 'Teaching Practice records',
        })
      : undefined,
    reload: () => {
      void query.refetch();
    },
  };
}
