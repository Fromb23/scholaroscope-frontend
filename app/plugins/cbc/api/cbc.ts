import { apiRelativePathFromTrustedNext } from '@/app/core/api/pagination';
import { normalizePaginated } from '@/app/core/api/unwrap';
// ============================================================================
// app/plugins/cbc/api/cbc.ts
// ============================================================================
//
// Base URL assumption: apiClient.baseURL = "/api/cbc"
// Public routes  → /api/cbc/<route>/
// Admin routes   → /api/cbc/admin/<route>/
//
// All reads use the public viewset.
// All writes (create / update / delete) use the admin viewset.
// ============================================================================

import { apiClient } from '@/app/core/api/client';
import type { PaginatedResponse } from '@/app/core/types/api';
import {
  Strand,
  StrandDetail,
  StrandFormData,
  SubStrand,
  SubStrandDetail,
  SubStrandFormData,
  LearningOutcome,
  LearningOutcomeFormData,
  EvidenceRecord,
  EvidenceFormData,
  BulkEvidenceData,
  StudentProgress,
  OutcomeAchievement,
  ClassProgress,
  OutcomeSession,
  OutcomeSessionWithEvidence,  // AC-4: outcomes action now returns evidence_count
  OutcomeSessionFormData,
  BulkOutcomeSessionData,
  OutcomeProgress,
  StudentProgressSummary,
  CohortSummaryEntry,
  TeachingSession,
  TeachingSessionSummary,
  RubricScale,
  BulkClassEvidenceData,
  BulkClassEvidenceResult,
  CompetencyDistribution,
  CBCProgressSummary,
  StrandOutcomeDistribution,
  OutcomeLearner,
  OutcomeConfidence,
  MyCBCTeachingLoad,
  CBCCatalog,
  SessionLearner,
  CbcAssessmentReportResult,
  CbcAssessmentReportResultFilters,
  CbcResultCohortOverview,
  CbcResultLearnerSummary,
} from '@/app/plugins/cbc/types/cbc';

export interface CbcCatalogueScopeParams extends Record<
  string,
  number | string | null | undefined
> {
  curriculum?: number;
  subject?: number;
  subject_profile?: number;
  cohort?: number;
  authority_mode?: 'teaching' | 'supervision';
}


// ============================================================================
// Strands
// ============================================================================

export const strandAPI = {
  getAll: async (params?: CbcCatalogueScopeParams) => {
    const response = await apiClient.get<Strand[]>('/cbc/strands/', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await apiClient.get<StrandDetail>(`/cbc/strands/${id}/`);
    return response.data;
  },

  getByCurriculum: async (
    curriculumId: number,
    scope?: Omit<CbcCatalogueScopeParams, 'curriculum'>,
  ) => {
    const response = await apiClient.get<StrandDetail[]>('/cbc/strands/by_curriculum/', {
      params: { curriculum_id: curriculumId, ...scope },
    });
    return response.data;
  },

  // Fix: was hitting /cbc/strands/by_subject/ (double-prefixed)
  getBySubject: async (subjectId: number) => {
    const response = await apiClient.get<StrandDetail[]>('/cbc/strands/by_subject/', {
      params: { subject_id: subjectId },
    });
    return response.data;
  },

  create: async (data: StrandFormData) => {
    const response = await apiClient.post<Strand>('/cbc/admin/strands/', data);
    return response.data;
  },

  update: async (id: number, data: Partial<StrandFormData>) => {
    const response = await apiClient.patch<Strand>(`/cbc/admin/strands/${id}/`, data);
    return response.data;
  },

  delete: async (id: number) => {
    await apiClient.delete(`/cbc/admin/strands/${id}/`);
  },
};


// ============================================================================
// Sub-Strands
// ============================================================================

export const subStrandAPI = {
  // Fix: reads were hitting /admin/sub-strands/ — reads belong on public viewset
  getAll: async (params?: { strand?: number }) => {
    const response = await apiClient.get<SubStrand[]>('/cbc/sub-strands/', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await apiClient.get<SubStrandDetail>(`/cbc/sub-strands/${id}/`);
    return response.data;
  },

  create: async (data: SubStrandFormData) => {
    const response = await apiClient.post<SubStrand>('/cbc/admin/sub-strands/', data);
    return response.data;
  },

  update: async (id: number, data: Partial<SubStrandFormData>) => {
    const response = await apiClient.patch<SubStrand>(`/cbc/admin/sub-strands/${id}/`, data);
    return response.data;
  },

  delete: async (id: number) => {
    await apiClient.delete(`/cbc/admin/sub-strands/${id}/`);
  },
};


// ============================================================================
// Learning Outcomes
// ============================================================================

export const learningOutcomeAPI = {
  // Fix: reads were all hitting /admin/learning-outcomes/ — reads on public viewset
  getAll: async (params?: { sub_strand?: number; level?: string; grade?: number }) => {
    const response = await apiClient.get<LearningOutcome[]>('/cbc/learning-outcomes/', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await apiClient.get<LearningOutcome>(`/cbc/learning-outcomes/${id}/`);
    return response.data;
  },

  // Fix: by_strand and by_level only exist on the public viewset, not admin
  getByStrand: async (strandId: number) => {
    const response = await apiClient.get<LearningOutcome[]>('/cbc/learning-outcomes/by_strand/', {
      params: { strand_id: strandId },
    });
    return response.data;
  },

  getByLevel: async (level: string) => {
    const response = await apiClient.get<LearningOutcome[]>('/cbc/learning-outcomes/by_level/', {
      params: { level },
    });
    return response.data;
  },

  create: async (data: LearningOutcomeFormData) => {
    const response = await apiClient.post<LearningOutcome>('/cbc/admin/learning-outcomes/', data);
    return response.data;
  },

  update: async (id: number, data: Partial<LearningOutcomeFormData>) => {
    const response = await apiClient.patch<LearningOutcome>(
      `/cbc/admin/learning-outcomes/${id}/`,
      data,
    );
    return response.data;
  },

  delete: async (id: number) => {
    await apiClient.delete(`/cbc/admin/learning-outcomes/${id}/`);
  },
};


// ============================================================================
// Evidence Records
// ============================================================================

export const evidenceAPI = {
  getAll: async (params?: {
    student?: number;
    source_id?: number;
    learning_outcome?: number;
    source_type?: string;
    evaluation_type?: string;
    observed_at?: string;
  }, next?: string, signal?: AbortSignal): Promise<PaginatedResponse<EvidenceRecord>> => {
    let page: string | undefined;
    if (next) {
      const url = new URL(apiRelativePathFromTrustedNext(next), 'http://localhost');
      page = url.searchParams.get('page') ?? undefined;
      if (url.pathname !== '/cbc/evidence/' || !page || !/^[1-9]\d*$/.test(page)) {
        throw new Error('Invalid evidence pagination link.');
      }
    }
    const response = await apiClient.get<PaginatedResponse<EvidenceRecord>>('/cbc/evidence/', { params: { ...params, ...(page ? { page } : {}) }, signal });
    const data = response.data;
    if (!data || !Array.isArray(data.results) || !Number.isInteger(data.count) || data.count < 0
      || !(data.next === null || typeof data.next === 'string')
      || !(data.previous === null || typeof data.previous === 'string')
      || data.count < data.results.length || (data.count > 0 && data.results.length === 0)) {
      throw new Error('Invalid evidence pagination response.');
    }
    return normalizePaginated(data);
  },

  getById: async (id: number) => {
    const response = await apiClient.get<EvidenceRecord>(`/cbc/evidence/${id}/`);
    return response.data;
  },

  getBySessionOutcome: async ({
    sessionId,
    learningOutcomeId,
  }: {
    sessionId: number;
    learningOutcomeId: number;
  }) => {
    const response = await apiClient.get<EvidenceRecord[]>('/cbc/evidence/by_session_outcome/', {
      params: {
        session_id: sessionId,
        learning_outcome_id: learningOutcomeId,
      },
    });
    return response.data;
  },

  create: async (data: EvidenceFormData & { operation_id: string; expected_revision: number }) => {
    const response = await apiClient.post<EvidenceRecord>('/cbc/evidence/', data);
    return response.data;
  },

  update: async (id: number, data: Partial<EvidenceFormData> & { operation_id: string; expected_revision: number }) => {
    const response = await apiClient.patch<EvidenceRecord>(`/cbc/evidence/${id}/`, data);
    return response.data;
  },

  delete: async (id: number, operationId: string, expectedRevision: number) => {
    await apiClient.delete(`/cbc/evidence/${id}/`, {
      data: { operation_id: operationId, expected_revision: expectedRevision },
    });
  },

  bulkCreate: async (data: BulkEvidenceData & { operation_id: string; expected_revision: 0 }) => {
    const response = await apiClient.post<{ detail: string; records: EvidenceRecord[] }>(
      '/cbc/evidence/bulk_create/',
      data,
    );
    return response.data;
  },

  getStudentProgress: async (studentId: number) => {
    const response = await apiClient.get<StudentProgress>('/cbc/evidence/student_progress/', {
      params: { student_id: studentId },
    });
    return response.data;
  },

  // Fix: was hitting /cbc/evidence/outcome_achievement/ (double-prefixed)
  getOutcomeAchievement: async (outcomeId: number) => {
    const response = await apiClient.get<OutcomeAchievement>('/cbc/evidence/outcome_achievement/', {
      params: { outcome_id: outcomeId },
    });
    return response.data;
  },

  // Fix: was hitting /cbc/evidence/class_progress/ (double-prefixed)
  getClassProgress: async (cohortId: number) => {
    const response = await apiClient.get<ClassProgress[]>('/cbc/evidence/class_progress/', {
      params: { cohort_id: cohortId },
    });
    return response.data;
  },
  studentConfidence: async (studentId: number) => {
    const response = await apiClient.get<OutcomeConfidence[]>(
      '/cbc/evidence/student_confidence/',
      { params: { student_id: studentId } },
    );
    return response.data;
  },
};


// ============================================================================
// Outcome Sessions
// ============================================================================

export const outcomeSessionAPI = {
  getAll: async (params?: {
    session?: number;
    learning_outcome?: number;
    covered?: boolean;
  }) => {
    const response = await apiClient.get<OutcomeSession[]>('/cbc/outcome-sessions/', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await apiClient.get<OutcomeSession>(`/cbc/outcome-sessions/${id}/`);
    return response.data;
  },

  bySession: async (sessionId: number) => {
    const response = await apiClient.get<OutcomeSession[]>('/cbc/outcome-sessions/by_session/', {
      params: { session_id: sessionId },
    });
    return response.data;
  },

  create: async (data: OutcomeSessionFormData) => {
    const response = await apiClient.post<OutcomeSession>('/cbc/outcome-sessions/', data);
    return response.data;
  },

  update: async (id: number, data: Partial<OutcomeSessionFormData>) => {
    const response = await apiClient.patch<OutcomeSession>(`/cbc/outcome-sessions/${id}/`, data);
    return response.data;
  },

  markCovered: async (id: number, notes?: string) => {
    const response = await apiClient.patch<OutcomeSession>(
      `/cbc/outcome-sessions/${id}/mark_covered/`,
      { notes: notes ?? '' },
    );
    return response.data;
  },

  // Fix: payload field renamed from learning_outcome_ids → outcome_ids
  // to match BulkOutcomeSessionSerializer after our serializer patch
  bulkCreate: async (data: BulkOutcomeSessionData) => {
    const response = await apiClient.post<{ detail: string; links: OutcomeSession[] }>(
      '/cbc/outcome-sessions/bulk_create/',
      data,
    );
    return response.data;
  },

  delete: async (id: number) => {
    await apiClient.delete(`/cbc/outcome-sessions/${id}/`);
  },
};


// ============================================================================
// Outcome Progress
// ============================================================================

export const outcomeProgressAPI = {
  getAll: async (params?: {
    student?: number;
    learning_outcome?: number;
    mastery_level?: string;
  }) => {
    const response = await apiClient.get<OutcomeProgress[]>('/cbc/outcome-progress/', { params });
    return response.data;
  },

  getById: async (id: number) => {
    const response = await apiClient.get<OutcomeProgress>(`/cbc/outcome-progress/${id}/`);
    return response.data;
  },

  cbcProgressSummary: async (params: {
    cohort_id: number;
    subject_id: number;
    cohort_subject_id?: number;
    cbc_cohort_subject_id?: number;
    instructor_id?: number;
    authority_mode: 'teaching' | 'supervision';
  }) => {
    const response = await apiClient.get<CBCProgressSummary>(
      '/cbc/outcome-progress/cbc_progress_summary/',
      { params },
    );
    return response.data;
  },

  outcomeDistribution: async (params: {
    learning_outcome_id: number;
    cohort_id: number;
  }) => {
    const response = await apiClient.get<CompetencyDistribution>(
      '/cbc/outcome-progress/outcome_distribution/',
      { params },
    );
    return response.data;
  },
  strandOutcomeDistribution: async (params: {
    strand_id: number;
    cohort_id: number;
    subject_id?: number;
  }) => {
    const response = await apiClient.get<StrandOutcomeDistribution[]>(
      '/cbc/outcome-progress/strand_outcome_distribution/',
      { params },
    );
    return response.data;
  },
  outcomeLearners: async (params: {
    learning_outcome_id: number;
    cohort_id: number;
    subject_id?: number;
    levels?: string;
  }) => {
    const response = await apiClient.get<OutcomeLearner[]>(
      '/cbc/outcome-progress/outcome_learners/',
      { params },
    );
    return response.data;
  },

  studentSummary: async (studentId: number) => {
    const response = await apiClient.get<StudentProgressSummary>(
      '/cbc/outcome-progress/student_summary/',
      { params: { student_id: studentId } },
    );
    return response.data;
  },

  cohortSummary: async (cohortId: number) => {
    const response = await apiClient.get<CohortSummaryEntry[]>(
      '/cbc/outcome-progress/cohort_summary/',
      { params: { cohort_id: cohortId } },
    );
    return response.data;
  },
};


// ============================================================================
// Teaching Sessions
// ============================================================================

export const teachingAPI = {
  getSessions: async (params?: {
    cohort?: number;
    subject?: number;
    date?: string;
  }) => {
    const response = await apiClient.get<TeachingSession[]>('/cbc/teaching-sessions/', { params });
    return response.data;
  },

  getRecentSessions: async (days: number = 30) => {
    const response = await apiClient.get<TeachingSession[]>('/cbc/teaching-sessions/recent/', {
      params: { days },
    });
    return response.data;
  },

  getTodaySessions: async () => {
    const response = await apiClient.get<TeachingSession[]>('/cbc/teaching-sessions/today/');
    return response.data;
  },

  getSession: async (sessionId: number) => {
    const response = await apiClient.get<TeachingSession>(`/cbc/teaching-sessions/${sessionId}/`);
    return response.data;
  },

  // AC-4 fix: return type updated to OutcomeSessionWithEvidence[]
  // The backend now annotates evidence_count on this queryset and uses
  // OutcomeSessionWithEvidenceSerializer — the type must reflect that.
  getSessionOutcomes: async (sessionId: number) => {
    const response = await apiClient.get<OutcomeSessionWithEvidence[]>(
      `/cbc/teaching-sessions/${sessionId}/outcomes/`,
    );
    return response.data;
  },

  getSessionLearners: async (sessionId: number) => {
    const response = await apiClient.get<SessionLearner[]>(
      `/cbc/teaching-sessions/${sessionId}/learners/`,
    );
    return response.data;
  },

  getSessionSummary: async (sessionId: number) => {
    const response = await apiClient.get<TeachingSessionSummary>(
      `/cbc/teaching-sessions/${sessionId}/summary/`,
    );
    return response.data;
  },
};
export const rubricScaleAPI = {
  getForSession: async (sessionId: number): Promise<RubricScale> => {
    const res = await apiClient.get<RubricScale>(
      `/cbc/teaching-sessions/${sessionId}/rubric-scale/`
    );
    return res.data;
  },
};

export const bulkEvidenceAPI = {
  createForClass: async (data: BulkClassEvidenceData & { operation_id: string; expected_revision: number }): Promise<BulkClassEvidenceResult> => {
    const res = await apiClient.post<BulkClassEvidenceResult>(
      '/cbc/evidence/bulk_create_class/',
      data,
    );
    return res.data;
  },
};

export const cbcTeachingLoadAPI = {
  myTeachingLoad: async (params?: import('@/app/core/lib/academicScope').OperationalScopeParams) => {
    const response = await apiClient.get<MyCBCTeachingLoad>(
      '/cbc/teaching-sessions/my_teaching_load/', { params }
    );
    return response.data;
  },
};

export const cbcCatalogAPI = {
  getCatalog: async () => {
    const response = await apiClient.get<CBCCatalog>('/cbc/strands/catalog/');
    return response.data;
  },
};

export const cbcSelectionAPI = {
  registerSubStrands: async (subStrandIds: number[]) => {
    const response = await apiClient.post<{ registered: number; total_requested: number }>(
      '/cbc/strands/register_sub_strands/',
      { sub_strand_ids: subStrandIds },
    );
    return response.data;
  },
  unregisterSubStrands: async (subStrandIds: number[]) => {
    const response = await apiClient.post<{
      hard_deleted: number;
      soft_unregistered: number;
      total_requested: number
    }>(
      '/cbc/strands/unregister_sub_strands/',
      { sub_strand_ids: subStrandIds },
    );
    return response.data;
  },
};

export const cbcAPI = {
  getAssessmentReportResults: async (
    filters?: CbcAssessmentReportResultFilters,
  ): Promise<CbcAssessmentReportResult[] | PaginatedResponse<CbcAssessmentReportResult>> => {
    const response = await apiClient.get<
      CbcAssessmentReportResult[] | PaginatedResponse<CbcAssessmentReportResult>
    >('/cbc/assessment-report-results/', { params: filters });
    return response.data;
  },

  getAssessmentReportResult: async (
    id: number,
    authorityMode: 'teaching' | 'supervision',
  ): Promise<CbcAssessmentReportResult> => {
    const response = await apiClient.get<CbcAssessmentReportResult>(
      `/cbc/assessment-report-results/${id}/`,
      { params: { authority_mode: authorityMode } },
    );
    return response.data;
  },

  getResultCohortOverview: async (
    filters?: CbcAssessmentReportResultFilters,
  ): Promise<CbcResultCohortOverview[]> => {
    const response = await apiClient.get<CbcResultCohortOverview[]>(
      '/cbc/assessment-report-results/cohort-overview/',
      { params: filters },
    );
    return response.data;
  },

  getResultCohortLearners: async (
    cohortId: number,
    filters?: CbcAssessmentReportResultFilters,
  ): Promise<PaginatedResponse<CbcResultLearnerSummary>> => {
    const response = await apiClient.get<PaginatedResponse<CbcResultLearnerSummary>>(
      '/cbc/assessment-report-results/cohort-learners/',
      { params: { ...filters, cohort: cohortId } },
    );
    return response.data;
  },

  getLearnerAssessmentReportResults: async (
    cohortId: number,
    learnerId: number,
    filters?: CbcAssessmentReportResultFilters,
  ): Promise<CbcAssessmentReportResult[]> => {
    const response = await apiClient.get<CbcAssessmentReportResult[]>(
      '/cbc/assessment-report-results/learner-results/',
      { params: { ...filters, cohort: cohortId, student: learnerId } },
    );
    return response.data;
  },

  computeAssessmentReportResults: async (payload: {
    source?: 'class_configuration' | 'institution_governance';
    term: number;
    cohort?: number;
    cohort_subject?: number;
    cbc_cohort_subject?: number;
  }): Promise<{
    detail: string;
    computed_count: number;
    term: string;
    class_scoped_only: boolean;
    errors: string[];
  }> => {
    const response = await apiClient.post('/cbc/assessment-report-results/compute/', payload);
    return response.data;
  },
};
