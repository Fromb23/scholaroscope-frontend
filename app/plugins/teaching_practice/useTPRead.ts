'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { resolveTeachingError } from '@/app/core/errors';

export function useTPKey() {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return ['teaching-practice', activeOrg?.id, user?.id, workspaceGeneration] as const;
}

export function useTPRead<T>(identity: readonly unknown[], load: () => Promise<T>, enabled = true) {
  const key = useTPKey();
  const query = useQuery({
    queryKey: [...key, ...identity],
    queryFn: load,
    enabled: Boolean(enabled && key[1] && key[2]),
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
