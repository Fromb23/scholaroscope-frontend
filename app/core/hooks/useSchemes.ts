'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { schemesAPI, type SchemeApplicationContext } from '@/app/core/api/schemes';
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
  SchemeSubjectStrandOption,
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
  const { workspaceGeneration } = useAuth();
  const generationRef = useRef(workspaceGeneration);
  useLayoutEffect(() => {
    generationRef.current = workspaceGeneration;
    return () => { generationRef.current = -1; };
  }, [workspaceGeneration]);
  const enabled = options.enabled ?? true;
  const [schemes, setSchemes] = useState<SchemeOfWork[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetchSchemes = useCallback(async () => {
    const generation = workspaceGeneration;
    if (!enabled) {
      setSchemes([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const data = await schemesAPI.listSchemes(withOperationalScope(params));
      if (generationRef.current !== generation) return;
      setSchemes(unwrapSchemes(data));
      setError(null);
    } catch (err) {
      if (generationRef.current !== generation) return;
      setSchemes([]);
      setError(getSchemeListMessage(err as ApiError));
    } finally {
      if (generationRef.current === generation) setLoading(false);
    }
  }, [enabled, params, workspaceGeneration]);

  useEffect(() => {
    setSchemes([]);
    void fetchSchemes();
  }, [fetchSchemes]);

  const downloadSchemeDocx = async (id: number, context?: SchemeApplicationContext): Promise<void> => {
    try {
      await schemesAPI.triggerSchemeDocxDownload(id, context);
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

export function useGenerateScheme() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const generateScheme = async (payload: GenerateSchemePayload): Promise<SchemeGenerationJob> => {
    try {
      setSubmitting(true);
      setError(null);
      return await schemesAPI.generateScheme(payload);
    } catch (err) {
      const message = resolveErrorMessage(
        err as ApiError,
        'We could not generate the draft scheme.',
      );
      setError(message);
      throw new Error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    generateScheme,
    submitting,
    error,
    clearError,
  };
}

export function useSchemeSubjectStrands(cohortSubjectId: number | null) {
  const [strands, setStrands] = useState<SchemeSubjectStrandOption[]>([]);
  const [loading, setLoading] = useState(Boolean(cohortSubjectId));
  const [error, setError] = useState<string | null>(null);

  const fetchStrands = useCallback(async () => {
    if (!cohortSubjectId) {
      setStrands([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      const data = await schemesAPI.getSubjectStrands(cohortSubjectId);
      setStrands(data);
      setError(null);
    } catch (err) {
      setStrands([]);
      setError(
        resolveErrorMessage(
          err as ApiError,
          'We could not load the strand range for this class subject.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [cohortSubjectId]);

  useEffect(() => {
    void fetchStrands();
  }, [fetchStrands]);

  return {
    strands,
    loading,
    error,
    refetch: fetchStrands,
  };
}

export function useSchemeDetail(schemeId: number | null) {
  const { workspaceGeneration } = useAuth();
  const generationRef = useRef(workspaceGeneration);
  useLayoutEffect(() => {
    generationRef.current = workspaceGeneration;
    return () => { generationRef.current = -1; };
  }, [workspaceGeneration]);
  const [scheme, setScheme] = useState<SchemeOfWork | null>(null);
  const [weeks, setWeeks] = useState<SchemeWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchScheme = useCallback(async () => {
    const generation = workspaceGeneration;
    if (!schemeId) {
      setScheme(null);
      setWeeks([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [schemeData, weekData] = await Promise.all([
        schemesAPI.getScheme(schemeId),
        schemesAPI.getSchemeWeeks(schemeId),
      ]);
      if (generationRef.current !== generation) return;
      setScheme(schemeData);
      setWeeks(weekData);
      setError(null);
    } catch (err) {
      if (generationRef.current !== generation) return;
      setScheme(null);
      setWeeks([]);
      setError(getSchemeDetailMessage(err as ApiError));
    } finally {
      if (generationRef.current === generation) setLoading(false);
    }
  }, [schemeId, workspaceGeneration]);

  useEffect(() => {
    setScheme(null);
    setWeeks([]);
    void fetchScheme();
  }, [fetchScheme]);

  const updateScheme = async (payload: SchemeUpdatePayload): Promise<SchemeOfWork> => {
    const generation = workspaceGeneration;
    if (!schemeId) {
      throw new Error('No scheme selected.');
    }

    try {
      const updated = await schemesAPI.updateScheme(schemeId, payload);
      if (generationRef.current !== generation) throw new Error('Workspace changed. Reopen this plan.');
      setScheme(updated);
      return updated;
    } catch (err) {
      throw new Error(getSchemeDetailMessage(err as ApiError));
    }
  };

  const updateWeek = async (
    weekId: number,
    payload: SchemeWeekUpdatePayload,
  ): Promise<SchemeWeek> => {
    const generation = workspaceGeneration;
    try {
      const updated = await schemesAPI.updateWeek(weekId, payload);
      if (generationRef.current !== generation) throw new Error('Workspace changed. Reopen this plan.');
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
    const generation = workspaceGeneration;
    try {
      const updated = await schemesAPI.updateEntry(entryId, payload);
      if (generationRef.current !== generation) throw new Error('Workspace changed. Reopen this plan.');
      setScheme((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          entries: (current.entries ?? []).map((entry) =>
            entry.id === updated.id ? updated : entry,
          ),
        };
      });
      return updated;
    } catch (err) {
      throw new Error(getSchemeDetailMessage(err as ApiError));
    }
  };

  const downloadSchemeDocx = async (context?: SchemeApplicationContext): Promise<void> => {
    if (!schemeId) {
      throw new Error('No scheme selected.');
    }

    try {
      await schemesAPI.triggerSchemeDocxDownload(schemeId, context);
    } catch (err) {
      throw new Error(
        resolveErrorMessage(err as ApiError, 'Could not download the scheme of work.'),
      );
    }
  };

  const removeApplication = async (applicationId: number): Promise<void> => {
    if (!schemeId) return;
    const generation = workspaceGeneration;
    const updated = await schemesAPI.detachApplication(schemeId, applicationId);
    if (generationRef.current !== generation) return;
    setScheme(updated);
  };

  const deleteSharedPlan = async (): Promise<void> => {
    if (!schemeId) return;
    await schemesAPI.deleteSharedPlan(schemeId);
  };

  return {
    scheme,
    weeks,
    loading,
    error,
    refetch: fetchScheme,
    updateScheme,
    updateWeek,
    updateEntry,
    removeApplication,
    deleteSharedPlan,
    downloadScheme: downloadSchemeDocx,
    downloadSchemeDocx,
  };
}
