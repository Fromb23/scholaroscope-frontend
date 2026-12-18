import type { SchemeCommand, SchemeSuggestion, CurriculumRangeInput } from '@/app/core/types/schemes';
import { apiClient } from '@/app/core/api/client';
import { downloadBlob, getDownloadFileName, normalizeBlobError } from '@/app/core/api/downloads';
import { withOperationalScope } from '@/app/core/lib/academicScope';
import type {
  GenerateSchemePayload,
  SchemeGenerationJob,
  InstructorSchemeDrilldown,
  SchemeEntry,
  SchemeEntryUpdatePayload,
  SchemeComplianceQueryParams,
  SchemeComplianceResponse,
  SchemeExportResponse,
  SchemeListQueryParams,
  SchemeListResponse,
  SchemeOfWork,
  SchemeSubjectStrandOption,
  SchemeUpdatePayload,
  SchemeWeek,
  SchemeWeekUpdatePayload,
  SchemeApplication,
  CompatibleCohortSubject,
} from '@/app/core/types/schemes';

import type { Term } from '@/app/core/types/academic';

export const SCHEMES_BASE_PATH = '/schemes';

export interface SchemeApplicationContext { application_id?: number; application_mode?: 'active' | 'historical'; }

async function downloadSchemeFile(
  id: number,
  endpoint: string,
  fallbackFileName: string,
  application?: number | string | null | SchemeApplicationContext,
): Promise<SchemeExportResponse> {
  try {
    const response = await apiClient.get<Blob>(`${SCHEMES_BASE_PATH}/${id}/${endpoint}`, {
      responseType: 'blob',
      params: typeof application === 'object' ? application : application ? { application } : undefined,
    });
    const fileName = getDownloadFileName(response.headers['content-disposition'], fallbackFileName);

    return {
      blob: response.data,
      fileName,
    };
  } catch (error) {
    return await normalizeBlobError(error);
  }
}

export const schemesAPI = {
  getTeacherSummary: async (term?: number, signal?: AbortSignal): Promise<{results: import('@/app/core/types/schemes').SchemeReviewSummary[]; count: number; historical_only: boolean}> =>
    (await apiClient.get(`${SCHEMES_BASE_PATH}/teacher-summary/`, { params: withOperationalScope(term ? {term} : {}), signal })).data,
  getTermReview: async (id: number, application: number, state: string, page: number, signal?: AbortSignal, historical = false): Promise<import('@/app/core/types/schemes').SchemeTermReview> =>
    (await apiClient.get(`${SCHEMES_BASE_PATH}/${id}/term-review/`, {params: {application, state, page, scope: 'all', ...(historical ? { application_mode: 'historical' } : {})}, signal})).data,
  lifecycle: async (id: number, payload: import('@/app/core/types/schemes').SchemeCommand & {
    action: 'remove_application' | 'delete' | 'archive' | 'unarchive'; application?: number;
  }): Promise<{ id: number; revision: number; action: string; affected_application_ids?: number[] }> => {
    if (payload.action === 'archive' || payload.action === 'unarchive') return (await apiClient.post(`${SCHEMES_BASE_PATH}/${id}/${payload.action}/`, payload)).data;
    const path = payload.action === 'delete' ? `${SCHEMES_BASE_PATH}/${id}/` : `${SCHEMES_BASE_PATH}/${id}/applications/${payload.application}/`;
    return (await apiClient.delete(path, { data: payload })).data;
  },
  planScheme: async (payload: GenerateSchemePayload): Promise<import('@/app/core/types/schemes').SchemePacingPlan> =>
    (await apiClient.post<import('@/app/core/types/schemes').SchemePacingPlan>(`${SCHEMES_BASE_PATH}/plan/`, payload)).data,
  getCurrentCapacity: async (id: number): Promise<import('@/app/core/types/schemes').SchemeCapacity> =>
    (await apiClient.get<import('@/app/core/types/schemes').SchemeCapacity>(`${SCHEMES_BASE_PATH}/${id}/current-capacity/`)).data,
  getCapacity: async (payload: Pick<GenerateSchemePayload, 'term' | 'cohort_subject' | 'lessons_per_week' | 'lesson_duration_minutes'> & { curriculum_range?: import('@/app/core/types/schemes').CurriculumRangeInput }): Promise<import('@/app/core/types/schemes').SchemeCapacity> =>
    (await apiClient.post<import('@/app/core/types/schemes').SchemeCapacity>(`${SCHEMES_BASE_PATH}/capacity/`, payload)).data,
  recoverTeachingDetailsJob: async (id: number): Promise<SchemeGenerationJob> =>
    (await apiClient.post<SchemeGenerationJob>(`${SCHEMES_BASE_PATH}/${id}/recover-teaching-details/`)).data,
  generateTeachingDetails: async (
    id: number, payload: import('@/app/core/types/schemes').TeachingDetailsCommand,
  ): Promise<SchemeGenerationJob> =>
    (await apiClient.post<SchemeGenerationJob>(`${SCHEMES_BASE_PATH}/${id}/teaching-details/`, payload)).data,
  getTeachingDetailsJob: async (id: number, signal?: AbortSignal): Promise<SchemeGenerationJob | null> =>
    (await apiClient.get<SchemeGenerationJob | null>(`${SCHEMES_BASE_PATH}/${id}/teaching-details/`, { signal })).data,
  getPreparationContext: async (entry: number, application: number): Promise<import('@/app/core/types/schemes').SchemePreparationContext> =>
    (await apiClient.get<import('@/app/core/types/schemes').SchemePreparationContext>(`${SCHEMES_BASE_PATH}/entries/${entry}/preparation-context/`, { params: { application } })).data,
  listSchemes: async (params?: SchemeListQueryParams): Promise<SchemeListResponse> => {
    const response = await apiClient.get<SchemeListResponse>(`${SCHEMES_BASE_PATH}/`, {
      params: withOperationalScope(params),
    });
    return response.data;
  },

  getCompliance: async (
    params: SchemeComplianceQueryParams,
  ): Promise<SchemeComplianceResponse> => {
    const response = await apiClient.get<SchemeComplianceResponse>(
      '/admin/schemes/compliance/',
      { params },
    );
    return response.data;
  },

  getInstructorSchemes: async (
    instructorId: number,
    params?: {
      scope?: 'current' | 'historical' | 'upcoming' | 'all';
      term?: number | string;
      term_id?: number | string;
      subject_id?: number | string;
    },
  ): Promise<InstructorSchemeDrilldown> => {
    const response = await apiClient.get<InstructorSchemeDrilldown>(
      `/admin/instructors/${instructorId}/schemes/`,
      { params: withOperationalScope(params) },
    );
    return response.data;
  },

  generateScheme: async (payload: GenerateSchemePayload): Promise<SchemeGenerationJob> => {
    const response = await apiClient.post<SchemeGenerationJob>(`${SCHEMES_BASE_PATH}/generate/`, payload);
    return response.data;
  },

  getGenerationJob: async (jobId: string, signal?: AbortSignal): Promise<SchemeGenerationJob> => {
    const response = await apiClient.get<SchemeGenerationJob>(
      `${SCHEMES_BASE_PATH}/generation-jobs/${jobId}/`,
      { signal },
    );
    return response.data;
  },

  getContentSuggestions: async (cohortSubjectId: number): Promise<SchemeSuggestion[]> => {
    return (await apiClient.get<SchemeSuggestion[]>(`${SCHEMES_BASE_PATH}/content-suggestions/`, { params: { cohort_subject_id: cohortSubjectId } })).data;
  },
  reviewScheme: async (id: number, command: SchemeCommand & { capacity_identity?: string; action: 'approve' | 'reopen' | 'adapt' | 'review_capacity'; entry_ids?: number[]; curriculum_range?: CurriculumRangeInput }): Promise<SchemeOfWork> => {
    return (await apiClient.post<SchemeOfWork>(`${SCHEMES_BASE_PATH}/${id}/review/`, command)).data;
  },
  getVersions: async (id: number): Promise<Array<{ revision: number; snapshot: SchemeOfWork }>> => {
    return (await apiClient.get<Array<{ revision: number; snapshot: SchemeOfWork }>>(`${SCHEMES_BASE_PATH}/${id}/versions/`)).data;
  },
  getScheme: async (id: number, application?: string | null, mode?: 'active' | 'historical'): Promise<SchemeOfWork> => {
    const response = await apiClient.get<SchemeOfWork>(`${SCHEMES_BASE_PATH}/${id}/`, { params: { scope: 'all', ...(application ? { application } : {}), ...(mode === 'historical' ? { application_mode: mode } : {}) } });
    return response.data;
  },

  getSchemeWeeks: async (id: number): Promise<SchemeWeek[]> => {
    const response = await apiClient.get<SchemeWeek[]>(`${SCHEMES_BASE_PATH}/${id}/weeks/`, { params: { scope: 'all' } });
    return response.data;
  },

  getCompatibleCohortSubjects: async (id: number, signal?: AbortSignal): Promise<CompatibleCohortSubject[]> => {
    const response = await apiClient.get<CompatibleCohortSubject[]>(
      `${SCHEMES_BASE_PATH}/${id}/compatible-cohort-subjects/`,
      { signal },
    );
    return response.data;
  },

  getPlanningTerms: async (cohortSubjectId: number): Promise<Term[]> =>
    (await apiClient.get<Term[]>(`${SCHEMES_BASE_PATH}/planning-terms/`, { params: { cohort_subject_id: cohortSubjectId } })).data,
  getGenerationCompatibleCohortSubjects: async (
    cohortSubjectId: number,
    lessonsPerWeek?: number,
    termId?: number,
  ): Promise<CompatibleCohortSubject[]> => {
    const response = await apiClient.get<CompatibleCohortSubject[]>(
      `${SCHEMES_BASE_PATH}/compatible-cohort-subjects/`,
      {
        params: {
          cohort_subject_id: cohortSubjectId,
          ...(termId ? { term: termId } : {}),
          ...(lessonsPerWeek ? { lessons_per_week: lessonsPerWeek } : {}),
        },
      },
    );
    return response.data;
  },

  applyToCohortSubjects: async (id: number, cohortSubjectIds: number[]): Promise<SchemeApplication[]> => {
    const response = await apiClient.post<SchemeApplication[]>(
      `${SCHEMES_BASE_PATH}/${id}/applications/`,
      { cohort_subject_ids: cohortSubjectIds },
    );
    return response.data;
  },

  detachApplication: async (id: number, applicationId: number): Promise<void> => {
    await apiClient.delete(`${SCHEMES_BASE_PATH}/${id}/applications/${applicationId}/`);
  },

  updateScheme: async (id: number, payload: SchemeUpdatePayload & SchemeCommand): Promise<SchemeOfWork> => {
    const response = await apiClient.patch<SchemeOfWork>(`${SCHEMES_BASE_PATH}/${id}/`, payload);
    return response.data;
  },

  updateWeek: async (id: number, payload: SchemeWeekUpdatePayload & SchemeCommand): Promise<SchemeWeek> => {
    const response = await apiClient.patch<SchemeWeek>(
      `${SCHEMES_BASE_PATH}/weeks/${id}/`,
      payload,
    );
    return response.data;
  },

  updateEntry: async (id: number, payload: SchemeEntryUpdatePayload & SchemeCommand): Promise<SchemeEntry> => {
    const response = await apiClient.patch<SchemeEntry>(
      `${SCHEMES_BASE_PATH}/entries/${id}/`,
      payload,
    );
    return response.data;
  },

  downloadSchemeDocx: async (id: number, application?: number | string | null | SchemeApplicationContext): Promise<SchemeExportResponse> => {
    return downloadSchemeFile(id, 'export-docx/', `scheme-of-work-${id}.docx`, application);
  },

  downloadScheme: async (id: number, application?: number | string | null | SchemeApplicationContext): Promise<SchemeExportResponse> => {
    return schemesAPI.downloadSchemeDocx(id, application);
  },

  triggerSchemeDocxDownload: async (id: number, application?: number | string | null | SchemeApplicationContext): Promise<void> => {
    const file = await schemesAPI.downloadSchemeDocx(id, application);
    downloadBlob(file.blob, file.fileName);
  },

  triggerSchemeDownload: async (id: number, application?: number | string | null | SchemeApplicationContext): Promise<void> => {
    await schemesAPI.triggerSchemeDocxDownload(id, application);
  },

  getSubjectStrands: async (cohortSubjectId: number): Promise<SchemeSubjectStrandOption[]> => {
    const response = await apiClient.get<SchemeSubjectStrandOption[]>(
      `${SCHEMES_BASE_PATH}/subject-strands/`,
      {
        params: { cohort_subject_id: cohortSubjectId },
      },
    );
    return response.data;
  },
};
