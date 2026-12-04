import { apiClient } from '@/app/core/api/client';

export type FollowUpSourceType = 'ASSIGNMENT' | 'ASSESSMENT';

export interface FollowUpSource {
  source_type: FollowUpSourceType;
  source_id: number;
}

export interface EvidenceFollowUp {
  id: number;
  student_id: number;
  student_name: string;
  learning_outcome_id: number;
  specific_skill: string;
  status: 'PENDING' | 'RESOLVED' | 'WAIVED';
  linked_follow_up_source: FollowUpSource | Record<string, never>;
  resolution_recheck_required: boolean;
  revision: number;
}

interface ResolutionPair {
  follow_up_id: number;
  evidence_record_id: number;
  expected_revision: number;
  expected_evidence_revision: number;
}

export const evidenceFollowUpAPI = {
  list: async (cohortSubjectId: number) => {
    const response = await apiClient.get<{ results: EvidenceFollowUp[] }>(
      '/cbc/evidence-follow-ups/',
      { params: { cohort_subject: cohortSubjectId } },
    );
    return response.data.results;
  },

  confirm: async (payload: { operation_id: string; pairs: ResolutionPair[] }) => {
    const response = await apiClient.post<{ resolved_count: number; revisions: Record<string, number> }>(
      '/cbc/evidence-follow-ups/confirm-resolutions/', payload,
    );
    return response.data;
  },

  link: async (followUpId: number, payload: FollowUpSource & {
    operation_id: string;
    expected_revision: number;
  }) => {
    const response = await apiClient.post<{ linked_follow_up_source: FollowUpSource; revision: number }>(
      `/cbc/evidence-follow-ups/${followUpId}/link-source/`, payload,
    );
    return response.data;
  },
};
