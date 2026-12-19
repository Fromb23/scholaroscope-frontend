'use client';

import { subscribeToLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import { subscribeToSessionDataChanged } from '@/app/core/lib/sessionEvents';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { captureWorkspaceAuthority, isWorkspaceAuthorityCurrent } from '@/app/core/runtime/workspaceGeneration';
import { useAuth } from '@/app/context/AuthContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { schemesAPI } from '@/app/core/api/schemes';
import { withOperationalScope } from '@/app/core/lib/academicScope';
import type { ApiError } from '@/app/core/types/errors';
import { resolveErrorMessage } from '@/app/core/types/errors';
import type {
  GenerateSchemePayload,
  SchemeGenerationJob,
  SchemeEntry,
  SchemeEntryUpdatePayload,
  SchemeComplianceQueryParams,
  SchemeComplianceResponse,
  SchemeListQueryParams,
  SchemeOfWork,
  SchemeUpdatePayload,
  SchemeWeek,
  SchemeWeekUpdatePayload,
} from '@/app/core/types/schemes';

function unwrapSchemes(data: SchemeOfWork[] | { results?: SchemeOfWork[] }): SchemeOfWork[] {
  return Array.isArray(data) ? data : (data?.results ?? []);
}

function getSchemeListMessage(error: ApiError): string {
  return resolveErrorMessage(error, 'We could not load schemes of work. Try again.');
}

function getSchemeDetailMessage(error: ApiError): string {
  const status = error?.response?.status;

  if (status === 403) {
    return 'You do not have access to this scheme of work.';
  }

  if (status === 404) {
    return 'This scheme of work could not be found.';
  }

  return resolveErrorMessage(error, 'We could not load this scheme of work. Try again.');
}

export function useSchemes(
  params?: SchemeListQueryParams,
  options: { enabled?: boolean } = {},
) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const requestSequence = useRef(0);
  const enabled = options.enabled ?? true;
  const [schemes, setSchemes] = useState<SchemeOfWork[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetchSchemes = useCallback(async () => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    const sequence = ++requestSequence.current;
    const current = () => isWorkspaceAuthorityCurrent(authority) && sequence === requestSequence.current;
    if (!enabled || !user?.id || !activeOrg?.id) {
      setSchemes([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const data = await schemesAPI.listSchemes(withOperationalScope(params));
      if (!current()) return;
      setSchemes(unwrapSchemes(data));
      setError(null);
    } catch (err) {
      if (!current()) return;
      setSchemes([]);
      setError(getSchemeListMessage(err as ApiError));
    } finally {
      if (current()) setLoading(false);
    }
  }, [enabled, params, activeOrg?.id, user?.id]);

  useEffect(() => {
    setSchemes([]);
    void fetchSchemes();
  }, [fetchSchemes, workspaceGeneration]);

  const downloadSchemeDocx = async (id: number): Promise<void> => {
    try {
      await schemesAPI.triggerSchemeDocxDownload(id);
    } catch (err) {
      throw new Error(
        resolveErrorMessage(err as ApiError, 'Could not download the scheme of work.'),
      );
    }
  };

  return {
    schemes,
    loading,
    error,
    refetch: fetchSchemes,
    downloadScheme: downloadSchemeDocx,
    downloadSchemeDocx,
  };
}

export function useSchemeCompliance(params: SchemeComplianceQueryParams | null) {
  const [data, setData] = useState<SchemeComplianceResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(params));
  const [error, setError] = useState<string | null>(null);

  const fetchCompliance = useCallback(async () => {
    if (!params) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const response = await schemesAPI.getCompliance(params);
      setData(response);
      setError(null);
    } catch (err) {
      setData(null);
      setError(resolveErrorMessage(err as ApiError, 'We could not load scheme compliance.'));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void fetchCompliance();
  }, [fetchCompliance]);

  return {
    data,
    loading,
    error,
    refetch: fetchCompliance,
  };
}

export function useGenerateScheme(draftIdentity = 'default') {
  const command = useProtectedCommand<
    GenerateSchemePayload & { operation_id: string; expected_revision: number },
    SchemeGenerationJob
  >({
    domain: 'scheme-generation',
    recordId: draftIdentity,
    execute: (content) => schemesAPI.generateScheme(content),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const generateScheme = async (payload: GenerateSchemePayload): Promise<SchemeGenerationJob> => {
    try {
      setSubmitting(true);
      setError(null);
      return await command.submit((operation_id) => ({
        ...payload,
        operation_id,
        expected_revision: 0,
      }));
    } catch (err) {
      const message = resolveErrorMessage(
        err as ApiError,
        'We could not generate the draft scheme.',
      );
      setError(message);
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    generateScheme,
    recoverPending: command.resolvePendingOperation,
    hasPendingOperation: command.hasPendingOperation,
    pendingReady: command.storageState !== 'loading',
    submitting,
    error,
    clearError,
  };
}

export function useSchemeSubjectStrands(cohortSubjectId: number | null) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  const query = useQuery({ queryKey: ['scheme-strands', activeOrg?.id, user?.id, workspaceGeneration, cohortSubjectId],
    queryFn: () => schemesAPI.getSubjectStrands(cohortSubjectId!), enabled: Boolean(user && activeOrg && cohortSubjectId) });
  return { strands: query.data ?? [], loading: query.isLoading, error: query.error ? getSchemeDetailMessage(query.error as ApiError) : null, refetch: query.refetch };
}

export function useSchemeDetail(schemeId: number | null, application?: string | null, mode: 'active' | 'historical' = 'active') {
  const { workspaceGeneration, activeOrg, user } = useAuth();
  const requestSequence = useRef(0);
  const [loadedApplication, setLoadedApplication] = useState([mode, application].join(':'));
  const [loadedGeneration, setLoadedGeneration] = useState(workspaceGeneration);
  const command = useProtectedCommand<{
    operation_id: string; expected_revision: number; kind: 'scheme' | 'week' | 'entry'; targetId: number;
    payload: SchemeUpdatePayload | SchemeWeekUpdatePayload | SchemeEntryUpdatePayload;
  }, SchemeOfWork | SchemeWeek | SchemeEntry>({ domain: 'scheme-edit', recordId: schemeId,
    execute: (content) => {
      const payload = { ...content.payload, operation_id: content.operation_id, expected_revision: content.expected_revision };
      if (content.kind === 'scheme') return schemesAPI.updateScheme(content.targetId, payload as SchemeUpdatePayload & import('@/app/core/types/schemes').SchemeCommand);
      if (content.kind === 'week') return schemesAPI.updateWeek(content.targetId, payload as SchemeWeekUpdatePayload & import('@/app/core/types/schemes').SchemeCommand);
      return schemesAPI.updateEntry(content.targetId, payload as SchemeEntryUpdatePayload & import('@/app/core/types/schemes').SchemeCommand);
    },
  });

  const [scheme, setScheme] = useState<SchemeOfWork | null>(null);
  const [weeks, setWeeks] = useState<SchemeWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchScheme = useCallback(async () => {
    const sequence = ++requestSequence.current;
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    if (!schemeId || !user?.id || !activeOrg?.id) {
      setScheme(null);
      setWeeks([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [schemeData, weekData] = await Promise.all([
        schemesAPI.getScheme(schemeId, application, mode),
        schemesAPI.getSchemeWeeks(schemeId),
      ]);
      if (!isWorkspaceAuthorityCurrent(authority) || sequence !== requestSequence.current) return;
      setLoadedApplication([mode, application].join(':'));
      setLoadedGeneration(workspaceGeneration);
      setScheme(schemeData);
      setWeeks(weekData);
      setError(null);
    } catch (err) {
      if (!isWorkspaceAuthorityCurrent(authority) || sequence !== requestSequence.current) return;
      setScheme(null);
      setWeeks([]);
      setLoadedApplication([mode, application].join(':'));
      setLoadedGeneration(workspaceGeneration);
      setError(getSchemeDetailMessage(err as ApiError));
    } finally {
      if (isWorkspaceAuthorityCurrent(authority) && sequence === requestSequence.current) setLoading(false);
    }
  }, [schemeId, application, mode, workspaceGeneration, activeOrg?.id, user?.id]);

  useEffect(() => {
    setScheme(null);
    setWeeks([]);
    void fetchScheme();
  }, [fetchScheme]);

  useEffect(() => subscribeToLessonPlanDataChanged(() => { void fetchScheme(); }), [fetchScheme]);
  useEffect(() => subscribeToSessionDataChanged(() => { void fetchScheme(); }), [fetchScheme]);

  const updateScheme = async (payload: SchemeUpdatePayload): Promise<SchemeOfWork> => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    if (!schemeId) {
      throw new Error('No scheme selected.');
    }

    try {
      const updated = await command.submit((operation_id) => ({ operation_id, expected_revision: scheme?.revision ?? 0, kind: 'scheme', targetId: schemeId, payload })) as SchemeOfWork;
      if (!isWorkspaceAuthorityCurrent(authority)) return updated;
      if (updated.mutation?.response_is_current === false) { await fetchScheme(); return updated; }
      setScheme((current) => ({ ...updated, entries: updated.entries?.map((entry) => {
        const prior = current?.entries?.find((row) => row.id === entry.id);
        return prior ? { ...entry, preparation: prior.preparation, reflection: prior.reflection, stream_coverage: prior.stream_coverage } : entry;
      }) }));
      return updated;
    } catch (err) {
      throw new Error(getSchemeDetailMessage(err as ApiError));
    }
  };

  const updateWeek = async (
    weekId: number,
    payload: SchemeWeekUpdatePayload,
  ): Promise<SchemeWeek> => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    try {
      const updated = await command.submit((operation_id) => ({ operation_id, expected_revision: scheme?.revision ?? 0, kind: 'week', targetId: weekId, payload })) as SchemeWeek;
      if (!isWorkspaceAuthorityCurrent(authority)) return updated;
      if (updated.mutation?.response_is_current === false) { await fetchScheme(); return updated; }
      setScheme((current) => current ? { ...current, revision: updated.scheme_revision ?? current.revision } : current);
      setWeeks((current) => current.map((week) => (week.id === updated.id ? updated : week)));
      return updated;
    } catch (err) {
      throw new Error(getSchemeDetailMessage(err as ApiError));
    }
  };

  const updateEntry = async (
    entryId: number,
    payload: SchemeEntryUpdatePayload,
  ): Promise<SchemeEntry> => {
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    try {
      const updated = await command.submit((operation_id) => ({ operation_id, expected_revision: scheme?.revision ?? 0, kind: 'entry', targetId: entryId, payload })) as SchemeEntry;
      if (!isWorkspaceAuthorityCurrent(authority)) return updated;
      if (updated.mutation?.response_is_current === false) { await fetchScheme(); return updated; }
      setScheme((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          revision: updated.scheme_revision ?? current.revision,
          entries: (current.entries ?? []).map((entry) =>
            entry.id === updated.id ? { ...updated, preparation: entry.preparation, reflection: entry.reflection, stream_coverage: entry.stream_coverage } : entry,
          ),
        };
      });
      return updated;
    } catch (err) {
      throw new Error(getSchemeDetailMessage(err as ApiError));
    }
  };

  const downloadSchemeDocx = async (): Promise<void> => {
    if (!schemeId) {
      throw new Error('No scheme selected.');
    }

    try {
      await schemesAPI.triggerSchemeDocxDownload(schemeId, { application_id: application ? Number(application) : undefined, application_mode: mode });
    } catch (err) {
      throw new Error(
        resolveErrorMessage(err as ApiError, 'Could not download the scheme of work.'),
      );
    }
  };

  return {
    scheme: loadedGeneration === workspaceGeneration && loadedApplication === [mode, application].join(':') && scheme?.id === schemeId ? scheme : null,
    weeks: loadedGeneration === workspaceGeneration ? weeks : [],
    loading: loadedGeneration !== workspaceGeneration || loadedApplication !== [mode, application].join(':') || loading,
    error,
    refetch: fetchScheme,
    updateScheme,
    updateWeek,
    updateEntry,
    downloadScheme: downloadSchemeDocx,
    downloadSchemeDocx,
  };
}

export function useSchemeSuggestions(cohortSubjectIds: number[]) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: ['scheme-suggestions', activeOrg?.id, user?.id, workspaceGeneration, cohortSubjectIds],
    queryFn: async () => (await Promise.all(cohortSubjectIds.map((id) => schemesAPI.getContentSuggestions(id)))).flat(),
    enabled: Boolean(activeOrg && user && cohortSubjectIds.length),
  });
}

export function useSchemeReview(scheme: SchemeOfWork) {
  return useProtectedCommand<import('@/app/core/types/schemes').SchemeCommand & {
    capacity_identity?: string; action: 'approve' | 'reopen' | 'adapt' | 'review_capacity'; entry_ids?: number[]; curriculum_range?: import('@/app/core/types/schemes').CurriculumRangeInput;
  }, SchemeOfWork>({ domain: 'scheme-review', recordId: scheme.id,
    execute: (content) => schemesAPI.reviewScheme(scheme.id, content) });
}
export function useSchemeVersions(schemeId: number, revision: number) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  return useQuery({ queryKey: ['scheme-versions', activeOrg?.id, user?.id, workspaceGeneration, schemeId, revision],
    queryFn: () => schemesAPI.getVersions(schemeId), enabled: Boolean(user && activeOrg) });
}

export function useSchemePlanningTerms(cohortSubjectId: number | null) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return useQuery({ queryKey: ['scheme-planning-terms', activeOrg?.id, user?.id, workspaceGeneration, cohortSubjectId],
    refetchOnMount: 'always',
    queryFn: () => schemesAPI.getPlanningTerms(cohortSubjectId!), enabled: Boolean(activeOrg && user && cohortSubjectId) });
}

export function useSchemeCapacity(payload: Parameters<typeof schemesAPI.getCapacity>[0] | null) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return useQuery({ queryKey: ['scheme-capacity', activeOrg?.id, user?.id, workspaceGeneration, payload],
    refetchOnMount: 'always', queryFn: () => schemesAPI.getCapacity(payload!),
    enabled: Boolean(payload && activeOrg && user) });
}

export function useSchemeSharing(schemeId: number | null, enabled: boolean) {
  const queryClient = useQueryClient();
  const { user, activeOrg, workspaceGeneration } = useAuth();
  const targets = useQuery({
    queryKey: ['scheme-application-targets', activeOrg?.id, user?.id, workspaceGeneration, schemeId, enabled],
    queryFn: ({ signal }) => schemesAPI.getCompatibleCohortSubjects(schemeId!, signal),
    enabled: Boolean(enabled && schemeId && user && activeOrg),
  });
  const apply = async (ids: number[]) => {
    if (!enabled) throw new Error('Assignment is not available. Refresh the scheme.');
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    const result = await schemesAPI.applyToCohortSubjects(schemeId!, ids);
    if (isWorkspaceAuthorityCurrent(authority)) {
      await queryClient.invalidateQueries({ queryKey: ['scheme-application-targets', activeOrg?.id, user?.id, workspaceGeneration, schemeId], refetchType: 'none' });
    }
    return result;
  };
  return { targets, apply };
}

export function useSchemeTeachingDetails(schemeId: number | null, enabled: boolean) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const scopeKey = `${schemeId}:${workspaceGeneration}:${user?.id}:${activeOrg?.id}`;
  const currentScope = useRef(scopeKey);
  const command = useProtectedCommand<
    import('@/app/core/types/schemes').TeachingDetailsCommand,
    SchemeGenerationJob
  >({
    domain: 'scheme-edit',
    recordId: schemeId ? `${schemeId}:teaching-details` : null,
    execute: (payload) => schemesAPI.generateTeachingDetails(schemeId!, payload),
  });
  const query = useQuery({
    queryKey: ['scheme-teaching-details', activeOrg?.id, user?.id, workspaceGeneration, schemeId],
    queryFn: ({ signal }) => schemesAPI.getTeachingDetailsJob(schemeId!, signal),
    enabled: Boolean(enabled && schemeId && activeOrg && user),
    refetchInterval: (query) =>
      ['QUEUED', 'PROCESSING'].includes(query.state.data?.status ?? '') ? 1500 : false,
  });
  useEffect(() => {
    currentScope.current = scopeKey;
    setError(null);
    setSubmitting(false);
    inFlight.current = false;
    return () => { currentScope.current = ''; };
  }, [scopeKey]);
  const generate = async (
    scope: { week_id?: number; entry_id?: number; application_id?: number },
    revision: number,
  ) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    const authority = captureWorkspaceAuthority(activeOrg?.id);
    try {
      await command.submit((operation_id) => ({
        ...scope,
        operation_id,
        expected_revision: revision,
      }));
      if (isWorkspaceAuthorityCurrent(authority) && currentScope.current === scopeKey) await query.refetch();
    } catch (err) {
      if (isWorkspaceAuthorityCurrent(authority) && currentScope.current === scopeKey)
        setError(
          resolveErrorMessage(
            err as ApiError,
            'Teaching details could not be queued. Retry to recover the request.',
          ),
        );
    } finally {
      if (isWorkspaceAuthorityCurrent(authority) && currentScope.current === scopeKey) {
        setSubmitting(false);
        inFlight.current = false;
      }
    }
  };
  return {
    job: query.data,
    error:
      error ??
      (query.error
        ? resolveErrorMessage(
            query.error as ApiError,
            'Teaching detail progress could not be loaded.',
          )
        : null),
    submitting,
    generate,
    hasPendingOperation: command.hasPendingOperation,
    recover: () => generate({}, 0),
    reload: query.refetch,
    recoverJob: async () => {
      const authority = captureWorkspaceAuthority(activeOrg?.id);
      try {
        await schemesAPI.recoverTeachingDetailsJob(schemeId!);
        if (isWorkspaceAuthorityCurrent(authority) && currentScope.current === scopeKey) await query.refetch();
      } catch (err) {
        if (isWorkspaceAuthorityCurrent(authority) && currentScope.current === scopeKey)
          setError(resolveErrorMessage(err as ApiError, 'Generation recovery failed. Try again.'));
      }
    },
  };
}


export function useSchemeLifecycle(id: number | null) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  const queryClient = useQueryClient();
  return useProtectedCommand<import('@/app/core/types/schemes').SchemeCommand & {
    action: 'remove_application' | 'delete' | 'archive' | 'unarchive'; application?: number;
  }, { id: number; revision: number; action: string; affected_application_ids?: number[] }>({ domain: 'scheme-lifecycle', recordId: id,
    execute: async (payload) => {
      const authority = captureWorkspaceAuthority(activeOrg?.id);
      const result = await schemesAPI.lifecycle(id!, payload);
      if (isWorkspaceAuthorityCurrent(authority)) {
        await queryClient.invalidateQueries({ predicate: ({ queryKey }) =>
          queryKey[1] === activeOrg?.id && queryKey[2] === user?.id && queryKey[3] === workspaceGeneration
          && ((['scheme-application-targets', 'preparation-entries'].includes(String(queryKey[0])) && queryKey[4] === id)
            || (queryKey[0] === 'scheme-preparation' && result.affected_application_ids?.includes(Number(queryKey[5])) === true)) });
      }
      return result;
    } });
}

export function useSchemeCapacityReview(schemeId: number) {
  const { activeOrg, user, workspaceGeneration } = useAuth();
  return useQuery({ queryKey: ['scheme-current-capacity', activeOrg?.id, user?.id, workspaceGeneration, schemeId],
    queryFn: () => schemesAPI.getCurrentCapacity(schemeId), enabled: false });
}
